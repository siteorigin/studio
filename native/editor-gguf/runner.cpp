// Private stdin/stdout, one token array per line. Never expose an HTTP service or a path from a chat.
#include "ggml-backend.h"
#include <filesystem>
#include <thread>
#include <utility>
#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#endif
#include "llama.h"
#include <nlohmann/json.hpp>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <iostream>
#include <memory>
#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
using json = nlohmann::json;
constexpr int window = 262144, short_window = 24576, max_new = 1024, batch = 512;
const int threads = static_cast<int>(std::clamp(std::thread::hardware_concurrency() / 2, 1u, 6u));
constexpr int vocabulary = 248320;
constexpr llama_token eos = 248046, pad = 248044, tool_start = 248058, tool_end = 248059;
using Model = std::unique_ptr<llama_model, decltype(&llama_model_free)>;
using Context = std::unique_ptr<llama_context, decltype(&llama_free)>;

// The two compact models share a layer count. The larger model has
// additional blocks. Check the width together with the depth.
constexpr bool supported_shape(int layers, int width) {
    return (layers == 24 && (width == 1024 || width == 2048)) || (layers == 32 && width == 2560);
}
static_assert(supported_shape(24, 1024) && supported_shape(24, 2048) && supported_shape(32, 2560));
static_assert(!supported_shape(24, 2560) && !supported_shape(32, 2048) && !supported_shape(28, 2560));

void check(bool good, const char *what) {
    if (!good)
        throw std::runtime_error(what);
}
int number(const json &v, int low, int high) {
    check(v.is_number_integer() && v >= low && v <= high, "integer out of bounds");
    return v.get<int>();
}
// llama.cpp reserves its entire KV buffer at startup. Grow by prompt plus
// reply, never by the user's ceiling. 4B attention needs 32 KiB/token at
// F16, 17 KiB at Q8_0 and 9 KiB at Q4_0, independent of weight precision.
constexpr uint32_t capacity(size_t needed, uint32_t resident = window) {
    for (uint32_t n : {4096, 8192, short_window, 32768, 65536, 131072})
        if (needed <= n)
            return n;
    return needed <= resident ? resident : window;
}
static_assert(capacity(1500 + max_new) == 4096 && capacity(8193) == short_window);
static_assert(capacity(65537) == 131072 && capacity(131073) == window);

constexpr uint64_t MiB = 1ull << 20;
struct CachePlan {
    ggml_type key, value;
    bool device;
    int micro;
};

constexpr uint64_t attention_bytes(uint32_t size, int layers, ggml_type type) {
    const auto per_token = (type == GGML_TYPE_Q8_0 ? 17ull : 9ull) * 1024;
    return per_token * size * (layers == 32 ? 8 : 3) / 8;
}
constexpr auto max_attention = attention_bytes(window, 32, GGML_TYPE_Q4_0);
constexpr auto min_workspace = 512 * MiB, min_host_output_workspace = 192 * MiB;
constexpr auto min_large_embedding = 497 * MiB;
static_assert(max_attention == 2304 * MiB);

// Vulkan reports the remaining application budget after the driver has
// accounted for the desktop. Allow for the graph, recurrent state and
// work buffers. Try a smaller batch before reducing precision.
constexpr CachePlan cache_plan(uint32_t size, int layers, int micro, std::optional<uint64_t> available,
                               bool host_output = false) {
    if (size <= short_window)
        return {GGML_TYPE_F16, GGML_TYPE_F16, available.has_value(), micro};
    const auto normal = size <= 131072 ? GGML_TYPE_Q8_0 : GGML_TYPE_Q4_0;
    if (!available && normal == GGML_TYPE_Q8_0) {
        // On CPU a quantized value forces the slow, non-tiled attention
        // kernel. Use matrix multiplication and bound the score workspace.
        return {normal, GGML_TYPE_F16, false, std::min(micro, int(16777216 / size))};
    }
    if (available) {
        for (auto type : {GGML_TYPE_Q8_0, GGML_TYPE_Q4_0}) {
            if (size > 131072 && type == GGML_TYPE_Q8_0)
                continue;
            const auto bytes = attention_bytes(size, layers, type);
            for (int chunk : {512, 256, 128}) {
                const auto scratch = chunk == 512 ? 1024 * MiB : chunk == 256 ? 640 * MiB : min_workspace;
                if (chunk <= micro && *available >= bytes + scratch)
                    return {type, type, true, chunk};
            }
            // With output on the host there is no large word projection
            // in the device graph. Allow for its smaller workspace.
            if (host_output && *available >= bytes + min_host_output_workspace)
                return {type, type, true, *available >= bytes + 256 * MiB ? 128 : 64};
        }
    }
    // Keep the GPU layers even when the full history must live on the host.
    return {normal, normal, false, micro};
}

// Free device budget after loading the 4B Q6 weights on a 6 GiB GPU.
static_assert(cache_plan(65536, 32, 256, 1843 * MiB).device);
static_assert(cache_plan(65536, 32, 256, 1843 * MiB).key == GGML_TYPE_Q8_0);
static_assert(cache_plan(131072, 32, 256, 1843 * MiB).device);
static_assert(cache_plan(131072, 32, 256, 1843 * MiB).key == GGML_TYPE_Q4_0);
static_assert(cache_plan(131072, 32, 256, 4096 * MiB).key == GGML_TYPE_Q8_0);
static_assert(cache_plan(131072, 24, 256, 1843 * MiB).key == GGML_TYPE_Q8_0);
static_assert(!cache_plan(262144, 32, 256, 1843 * MiB).device);
static_assert(cache_plan(65536, 32, 256, std::nullopt).value == GGML_TYPE_F16);
static_assert(cache_plan(131072, 32, 512, std::nullopt).micro == 128);
static_assert(cache_plan(262144, 32, 512, std::nullopt).value == GGML_TYPE_Q4_0);

// Number of layers to keep on the device when reserving the largest
// attention cache, or zero to keep the original weight placement. In the
// 4B downloads the tied embedding is at least 497 MiB and the first three
// recurrent blocks are at least 79 MiB each. Block four needs attention.
constexpr int split_gpu_layers(uint32_t size, int layers, int loaded, uint64_t remaining, bool host_output = false) {
    if (size <= 131072 || layers != 32 || (!host_output && loaded < 33))
        return 0;
    const auto bytes = attention_bytes(size, layers, GGML_TYPE_Q4_0);
    if (remaining >= bytes + (host_output ? min_host_output_workspace : min_workspace))
        return 0;
    const auto released = host_output ? 0 : min_large_embedding;
    for (int host = 0; host <= 3; ++host)
        if (remaining + released + host * 79 * MiB >= bytes + min_host_output_workspace)
            return 33 - host;
    return 0;
}

// Use one extra allocation size above 128K when it keeps attention on the
// GPU. If 256K fits only by moving recurrent blocks to the CPU, 224K saves
// 288 MiB on Large. That covers all three blocks at our budget of 79 MiB
// each, so shorter prompts can keep every transformer block on the GPU.
constexpr uint32_t resident_window(int layers, int loaded, uint64_t remaining, bool host_output) {
    if (!loaded || !remaining)
        return window;
    for (uint32_t size = window; size > 131072; size -= 32768) {
        if (cache_plan(size, layers, 256, remaining, host_output).device)
            return size;
        const int split = split_gpu_layers(size, layers, loaded, remaining, host_output);
        if (split)
            return size == window && split < 33 ? window - 32768 : size;
    }
    return window;
}

// A full 4B GPU layout can keep its eight attention layers on a 6 GiB card
// even if room must be made for a 256K cache. Leave short prompts alone.
static_assert(split_gpu_layers(131072, 32, 99, 1843 * MiB) == 0);
static_assert(split_gpu_layers(window, 24, 99, 1843 * MiB) == 0);
static_assert(split_gpu_layers(window, 32, 23, 1843 * MiB) == 0);
static_assert(split_gpu_layers(window, 32, 99, 1843 * MiB) == 31);
static_assert(split_gpu_layers(window, 32, 99, 1800 * MiB) == 30);
static_assert(split_gpu_layers(window, 32, 99, 2200 * MiB) == 33);
static_assert(split_gpu_layers(window, 32, 99, 3072 * MiB) == 0);
static_assert(split_gpu_layers(window, 32, 99, 1024 * MiB) == 0);
static_assert(cache_plan(window, 32, 256, 2620 * MiB, true).device);
static_assert(!cache_plan(window, 32, 256, 2400 * MiB, true).device);
static_assert(cache_plan(window, 32, 512, 2620 * MiB, true).micro == 128);
static_assert(cache_plan(window, 32, 256, 2516 * MiB, true).micro == 64);
static_assert(cache_plan(window, 32, 256, 2516 * MiB, true).device);
static_assert(!cache_plan(window, 32, 256, 2495 * MiB, true).device);
static_assert(resident_window(32, 23, 1518 * MiB, true) == 160 * 1024);
static_assert(resident_window(32, 99, 1843 * MiB, false) == 224 * 1024);
static_assert(split_gpu_layers(224 * 1024, 32, 99, 1843 * MiB) == 33);
static_assert(split_gpu_layers(224 * 1024, 32, 99, 1762 * MiB) == 33);
static_assert(resident_window(32, 99, 1999 * MiB, false) == window);
static_assert(resident_window(32, 33, 2400 * MiB, true) == 224 * 1024);
static_assert(resident_window(32, 33, 2496 * MiB, true) == window);
static_assert(capacity(224 * 1024, 224 * 1024) == 224 * 1024 && capacity(224 * 1024 + 1, 224 * 1024) == window);
static_assert(resident_window(32, 99, 1420 * MiB, false) == 192 * 1024);
static_assert(resident_window(32, 99, 1580 * MiB, false) == 224 * 1024);
static_assert(resident_window(32, 99, 700 * MiB, false) == window);
static_assert(resident_window(24, 99, 1518 * MiB, false) == window);
static_assert(resident_window(24, 99, 1100 * MiB, false) == 160 * 1024);
static_assert(resident_window(24, 99, 1200 * MiB, false) == 192 * 1024);
static_assert(resident_window(24, 99, 1300 * MiB, false) == 224 * 1024);
static_assert(resident_window(24, 0, 0, false) == window);
static_assert(resident_window(32, 23, 1518 * MiB, false) == window);
static_assert(capacity(131073, 163840) == 163840 && capacity(163841, 163840) == window);
static_assert(capacity(131072, 163840) == 131072);
static_assert(split_gpu_layers(163840, 32, 23, 1518 * MiB, true) == 31);
static_assert(split_gpu_layers(window, 32, 23, 1518 * MiB, true) == 0);
static_assert(cache_plan(163840, 32, 256, 1747 * MiB, true).device);

std::optional<uint64_t> gpu_budget(ggml_backend_dev_t gpu) {
    if (!gpu)
        return std::nullopt;
    size_t available = 0, total = 0;
    ggml_backend_dev_memory(gpu, &available, &total);
    return available <= total ? available : 0;
}

Context open_context(llama_model *m, uint32_t size, CachePlan plan, bool offload_ops) {
    auto opts = llama_context_default_params();
    opts.n_ctx = size;
    opts.type_k = plan.key;
    opts.type_v = plan.value;
    if (size > short_window)
        opts.flash_attn_type = plan.value == GGML_TYPE_F16 ? LLAMA_FLASH_ATTN_TYPE_DISABLED : LLAMA_FLASH_ATTN_TYPE_ENABLED;
    opts.n_batch = batch;
    opts.n_ubatch = plan.micro;
    opts.n_seq_max = 1;
    opts.n_threads = opts.n_threads_batch = threads;
    opts.offload_kqv = plan.device;
    opts.op_offload = offload_ops;
    Context ctx(llama_init_from_model(m, opts), llama_free);
    check(ctx && llama_n_ctx(ctx.get()) == size, "context initialization failed");
    llama_set_n_threads(ctx.get(), threads, threads);
    return ctx;
}
// Same ceiling for identical repeated blocks as the native MLX evaluation.
bool looping(const std::vector<llama_token> &tokens) {
    auto end = tokens.cend();
    return tokens.size() >= 384 && tokens.size() % 128 == 0 && std::equal(end - 128, end, end - 256) &&
           std::equal(end - 128, end, end - 384);
}
// Save one earlier set of recurrent states. llama.cpp's hybrid partial
// state omits all attention data, which can be trimmed in place on restore.
struct Checkpoint {
    size_t count = 0;
    std::vector<uint8_t> state;
    static constexpr auto flags = LLAMA_STATE_SEQ_FLAGS_PARTIAL_ONLY;

    void save(llama_context *ctx, size_t position) {
        count = 0;
        const auto bytes = llama_state_seq_get_size_ext(ctx, 0, flags);
        if (!bytes || bytes > (64u << 20))
            return;
        state.resize(bytes);
        if (llama_state_seq_get_data_ext(ctx, state.data(), bytes, 0, flags) == bytes)
            count = position;
    }
    bool restore(llama_context *ctx) const {
        return llama_state_seq_set_data_ext(ctx, state.data(), state.size(), 0, flags) == state.size() &&
               llama_memory_seq_rm(llama_get_memory(ctx), 0, static_cast<llama_pos>(count), -1) &&
               llama_memory_seq_pos_max(llama_get_memory(ctx), 0) == static_cast<llama_pos>(count - 1);
    }
};

struct Turn {
    Context context;
    std::vector<llama_token> prefix;
    Checkpoint checkpoint;
    uint32_t resident;

    size_t resume(const std::vector<llama_token> &tokens) const {
        const auto end = prefix.size();
        if (!end || llama_memory_seq_pos_max(llama_get_memory(context.get()), 0) != static_cast<llama_pos>(end - 1))
            return 0;
        if (tokens.size() > end && tokens[end] == eos && std::equal(prefix.begin(), prefix.end(), tokens.begin()))
            return end;
        const auto n = checkpoint.count;
        if (n && tokens.size() > n && std::equal(prefix.begin(), prefix.begin() + n, tokens.begin()) &&
            checkpoint.restore(context.get()))
            return n;
        return 0;
    }
};
template <typename Allocate>
json generate(const json &request, Turn &turn, const Allocate &allocate) {
    const bool tool = request.contains("toolContext");
    const bool chat = tool && request.contains("chatCheckpoint");
    check(request.is_object() && request.size() == (chat ? 5 : tool ? 4 : 3), "unexpected frame");
    const bool follow = tool && request.at("toolContext") == "continue";
    check(!tool || follow || request.at("toolContext") == "start", "invalid continuation");
    const auto id = number(request.at("id"), 0, 2147483647);
    const auto limit = number(request.at("limit"), 1, max_new);
    const auto &prompt = request.at("prompt");
    check(prompt.is_array() && !prompt.empty() && prompt.size() + limit <= window, "prompt exceeds context");
    // The app can suggest the end of stable tools or prior messages.
    // A suggested boundary is never evidence of a prefix match.
    const size_t anchor = chat ? number(request.at("chatCheckpoint"), 0, int(prompt.size())) : 0;
    const size_t tail = prompt.size() > 128 ? prompt.size() - 128 : 0;
    const size_t target = anchor >= 1024 ? std::min(tail, anchor) : tail;
    std::vector<llama_token> tokens;
    tokens.reserve(prompt.size());
    for (const auto &v : prompt)
        tokens.push_back(number(v, 0, 248069));
    const auto size = capacity(tokens.size() + limit, turn.resident);
    // A new allocation or change in KV precision always starts cold.
    if (turn.context && llama_n_ctx(turn.context.get()) != size) {
        turn.context.reset();
        turn.prefix.clear();
    }
    const size_t reused = follow ? turn.resume(tokens) : 0;
    if (!turn.prefix.empty() && !reused)
        turn.context.reset();
    turn.prefix.clear();
    if (!reused)
        turn.checkpoint = {};
    if (!turn.context)
        turn.context = allocate(size);
    auto ctx = turn.context.get();
    // On a CPU even a prompt below 24K can take several minutes.
    // Leave fast requests quiet and only report completed work.
    auto last = std::chrono::steady_clock::now();
    const auto progress = [&](size_t processed) {
        if (size <= short_window) {
            const auto now = std::chrono::steady_clock::now();
            if (now - last < std::chrono::seconds(5))
                return;
            last = now;
        }
        std::cout << json{{"id", id}, {"processed", processed}}.dump() << std::endl;
        check(std::cout.good(), "pipe closed");
    };
    for (size_t i = reused; i < tokens.size(); i += batch) {
        auto n = static_cast<int>(std::min<size_t>(batch, tokens.size() - i));
        check(llama_decode(ctx, llama_batch_get_one(tokens.data() + i, n)) == 0, "prompt evaluation failed");
        // A CPU batch near the end of a very long prompt can take tens
        // of seconds. Report each completed batch to the stall watchdog.
        progress(i + n);
        const auto point = i + n;
        if (tool && point >= 1024 && point <= target && target - point < batch)
            turn.checkpoint.save(ctx, i + n);
    }
    std::vector<llama_token> out;
    out.reserve(limit);
    bool complete = false;
    const char *stop = "limit";
    for (int i = 0; i < limit; ++i) {
        const float *logits = llama_get_logits_ith(ctx, -1);
        check(logits != nullptr, "no next token");
        const auto best = std::max_element(logits, logits + vocabulary);
        check(std::isfinite(*best), "non-finite model output");
        llama_token candidate = static_cast<llama_token>(best - logits);
        if (candidate == eos || candidate == pad) {
            complete = candidate == eos;
            stop = "eos";
            break;
        }
        check(candidate <= 248069, "invalid token");
        out.push_back(candidate);
        if (out.size() % 16 == 0)
            progress(tokens.size() + out.size());
        if (looping(out)) {
            stop = "repeat";
            break;
        }
        if (i + 1 < limit)
            check(llama_decode(ctx, llama_batch_get_one(&candidate, 1)) == 0, "generation failed");
    }
    const bool call = !out.empty() && out.front() == tool_start && out.back() == tool_end;
    if (tool && complete && !out.empty() && (call || (chat && turn.checkpoint.count))) {
        tokens.insert(tokens.end(), out.begin(), out.end());
        turn.prefix = std::move(tokens);
    } else {
        turn.checkpoint = {};
        turn.context.reset();
    }
    return json{{"id", id}, {"tokens", out}, {"stop", stop}, {"cachedTokens", reused}};
}
// Keep a GiB available for inference buffers and the desktop. If the
// whole model won't fit, share the work with the CPU. The smallest
// supported network has 24 blocks, so this is conservative for 4B.
constexpr int gpu_layers(uint64_t bytes, uint64_t available) {
    constexpr uint64_t reserve = 1024ull * 1024 * 1024;
    if (!bytes || available <= reserve)
        return 0;
    const auto budget = available - reserve;
    if (bytes <= budget)
        return 99;
    // Require space for at least half the weights after reserving the buffers.
    if (budget < bytes - budget)
        return 0;
    const auto per_layer = bytes / 24 + (bytes % 24 != 0);
    return static_cast<int>(budget / per_layer);
}

static_assert(gpu_layers(4482402752ull, 5403312128ull) == 23);
static_assert(gpu_layers(3464055232ull, 5403312128ull) == 99);
static_assert(gpu_layers(4482402752ull, 3072ull << 20) == 0);
static_assert(gpu_layers(4482402752ull, 512ull << 20) == 0);

// Only the Large downloads exceed 2 GiB. When just the tied word weights
// don't fit, put them on the host instead of moving attention blocks and
// their caches to the CPU. Keep the same 1 GiB reserve in both checks.
constexpr bool initial_host_output(uint64_t bytes, uint64_t available) {
    return bytes > 2048 * MiB && gpu_layers(bytes, available) != 99 &&
           gpu_layers(bytes - min_large_embedding, available) == 99;
}
static_assert(initial_host_output(4482402752ull, 5403312128ull));
static_assert(!initial_host_output(4482402752ull, 5632 * MiB));
static_assert(!initial_host_output(4482402752ull, 4608 * MiB));
static_assert(!initial_host_output(3464055232ull, 5403312128ull));
static_assert(!initial_host_output(2012012096ull, 2650 * MiB));
static_assert(!initial_host_output(4482402752ull, 0));
static_assert(cache_plan(131072, 32, 256, 1518 * MiB, true).device);
static_assert(cache_plan(131072, 32, 256, 1518 * MiB, true).key == GGML_TYPE_Q4_0);
static_assert(!cache_plan(131072, 32, 256, 1518 * MiB).device);

struct Offload {
    ggml_backend_dev_t device = nullptr;
    int layers = 0;
    bool host_output = false;
};
Offload choose_gpu(const std::filesystem::path &path) {
    const auto bytes = std::filesystem::file_size(path);
    Offload best;
    size_t maximum = 0;
    for (size_t i = 0; i < ggml_backend_dev_count(); ++i) {
        auto device = ggml_backend_dev_get(i);
        if (ggml_backend_dev_type(device) != GGML_BACKEND_DEVICE_TYPE_GPU)
            continue;
        const auto available = gpu_budget(device).value_or(0);
        const int layers = gpu_layers(bytes, available);
        if (layers && available > maximum) {
            best = {device, layers, initial_host_output(bytes, available)};
            maximum = available;
        }
    }
    return best;
}
Model load_model(const std::filesystem::path &path, llama_model_params mp) {
    Model model(llama_model_load_from_file(path.u8string().c_str(), mp), llama_model_free);
    check(model != nullptr, "model load failed");
    const auto *vocab = llama_model_get_vocab(model.get());
    char architecture[32] = {};
    check(llama_model_meta_val_str(model.get(), "general.architecture", architecture, sizeof(architecture)) >
                  0 &&
              std::string(architecture) == "qwen35" &&
              supported_shape(llama_model_n_layer(model.get()), llama_model_n_embd(model.get())) &&
              llama_model_n_ctx_train(model.get()) >= window,
          "wrong architecture");
    check(vocab && llama_vocab_n_tokens(vocab) == vocabulary && llama_vocab_eos(vocab) == eos &&
              llama_vocab_pad(vocab) == pad,
          "wrong vocabulary");
    return model;
}

void serve(const std::filesystem::path &path, bool cpu, int micro_batch) {
#ifdef _WIN32
    // A change in placement can reopen the model. Keep the verified file
    // read-only and deny replacement for the entire lifetime of the helper.
    auto file = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING,
                            FILE_ATTRIBUTE_NORMAL, nullptr);
    check(file != INVALID_HANDLE_VALUE, "model unavailable");
    std::unique_ptr<void, decltype(&CloseHandle)> lock(file, CloseHandle);
#endif
    const auto offload = cpu ? Offload{} : choose_gpu(path);
    auto gpu = offload.device;
    ggml_backend_dev_t devices[] = {gpu, nullptr};
    auto mp = llama_model_default_params();
    mp.devices = devices;
    mp.split_mode = LLAMA_SPLIT_MODE_NONE;
    mp.main_gpu = 0;
    const llama_model_tensor_buft_override host[] = {
        {R"(^token_embd\.weight$)", ggml_backend_cpu_buffer_type()}, {nullptr, nullptr}};
    const int normal = offload.host_output ? 33 : 0;
    int split = normal;
    const auto load = [&] {
        mp.n_gpu_layers = split ? split : offload.layers;
        mp.tensor_buft_overrides = split ? host : nullptr;
        return load_model(path, mp);
    };
    Model model = load();
    const auto layers = llama_model_n_layer(model.get());
    const auto initial = gpu_budget(gpu).value_or(0);
    const auto resident = resident_window(layers, offload.layers, initial, offload.host_output);
    const auto allocate = [&](uint32_t size) {
        auto budget = gpu_budget(gpu);
        // Price both long allocations against the normal placement. Once
        // split, the live budget already includes the space we recovered.
        const auto available = split == normal ? budget.value_or(0) : initial;
        const auto suggested = split_gpu_layers(size, layers, offload.layers, available, offload.host_output);
        const int placement = suggested ? suggested : normal;
        if (placement != split) {
            // The old context is already gone. Never keep two sets of
            // weights. Return to normal placement on the next short edit.
            model.reset();
            split = placement;
            model = load();
            budget = gpu_budget(gpu);
        }
        const auto plan = cache_plan(size, llama_model_n_layer(model.get()), micro_batch, budget, split != 0);
        // Offloading the host projection would copy the embedding right back.
        return open_context(model.get(), size, plan, gpu && !split);
    };
    Turn turn{allocate(capacity(1)), {}, {}, resident};
    std::cout << json{{"ready", true}, {"toolContext", true}, {"chatContext", true}, {"context", window}, {"backend", gpu ? "vulkan" : "cpu"}}.dump()
              << std::endl;
    std::string line;
    // Reject damaged or oversized input. Do not replay the last request or log its contents.
    while (std::getline(std::cin, line)) {
        check(!line.empty() && line.size() <= 2 * 1024 * 1024, "invalid frame");
        auto reply = generate(json::parse(line), turn, allocate);
        std::cout << reply.dump() << std::endl;
        check(std::cout.good(), "pipe closed");
    }
}
} // namespace
#ifdef _WIN32
int wmain(int argc, wchar_t **argv) {
    SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_APPLICATION_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
#else
int main(int argc, char **argv) {
#endif
    if (argc < 2 || argc > 4)
        return 2;
    bool cpu = false;
    int micro_batch = 256;
    for (int i = 2; i < argc; ++i) {
        const std::filesystem::path flag(argv[i]);
        if (flag == "--cpu" && !cpu)
            cpu = true;
        else if (flag == "--compact" && micro_batch == 256)
            micro_batch = 128;
        else if (flag == "--fast" && micro_batch == 256)
            micro_batch = batch;
        else
            return 2;
    }
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
#if defined(_WIN32) || defined(__linux__)
    // Load only pinned libraries in this helper's verified directory. The ggml
    // loader checks the CPU score before calling the optimized entry point.
    const auto directory = std::filesystem::absolute(argv[0]).parent_path();
    auto load = [&](const char *file) { return ggml_backend_load((directory / file).u8string().c_str()); };
#ifdef _WIN32
    if (!load("ggml-cpu-haswell.dll") && !load("ggml-cpu-x64.dll"))
        return 5;
    if (!cpu)
        load("ggml-vulkan.dll");
#else
    if (!load("libggml-cpu-haswell.so") && !load("libggml-cpu-x64.so"))
        return 5;
#endif
#endif
    llama_backend_init();
    int status = 0;
    try {
        serve(argv[1], cpu, micro_batch);
    } catch (const json::exception &) {
        std::cerr << "invalid input frame\n";
        status = 2;
    } catch (const std::exception &) {
        std::cerr << "inference failed\n";
        status = 3;
    } catch (...) {
        std::cerr << "runner failed\n";
        status = 4;
    }
    llama_backend_free();
    return status;
}
