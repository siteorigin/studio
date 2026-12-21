// Inference only. Studio supplies the already templated tokens and owns the tool protocol.

import Foundation
import MLX
import MLXLLM
import MLXLMCommon

private let context = 262144, shortWindow = 24576
private let endOfText = 248044, endOfTurn = 248046
private struct Request: Decodable {
    let id: Int
    let prompt: [Int32]
    let limit: Int
    enum ToolContext: String, Decodable { case start, `continue` }
    let toolContext: ToolContext?
    let chatCheckpoint: Int?
}
// Attention can drop a suffix, but Gated DeltaNet cannot. Keep one earlier
// set of recurrent states. Both positions share the same attention buffers.
private struct Checkpoint {
    let count: Int
    let layers: [KVCache]

    // MambaCache is mutable. A resumed branch must not write its newer
    // state back into the checkpoint if the next request rewinds again.
    static func copyRecurrent(_ layers: [KVCache]) -> [KVCache] {
        layers.map { $0 is MambaCache ? $0.copy() : $0 }
    }

    func restore(from end: Int) -> Bool {
        for layer in layers where !(layer is MambaCache) {
            guard layer.offset == end, layer.trim(end - count) == end - count,
                layer.offset == count else { return false }
        }
        return true
    }
}

private struct Turn {
    let bits: Int
    let prefix: [Int32]
    let cache: [KVCache]
    let checkpoint: Checkpoint?

    func resume(_ prompt: [Int32]) -> (Int, [KVCache])? {
        if prompt.count > prefix.count && prompt.starts(with: prefix) {
            return (prefix.count, cache)
        }
        if let checkpoint, prompt.count > checkpoint.count,
            prompt.starts(with: prefix.prefix(checkpoint.count)),
            checkpoint.restore(from: prefix.count) {
            return (checkpoint.count, Checkpoint.copyRecurrent(checkpoint.layers))
        }
        return nil
    }
}
private enum EngineError: Error { case invalid }
private func emit(_ value: [String: Any]) throws {
    var out = try JSONSerialization.data(withJSONObject: value)
    out.append(10)
    try FileHandle.standardOutput.write(contentsOf: out)
}
// Prefill chunking bounds the temporary work done on a long prompt. Neither the
// cache retained between allocations nor the chunk length changes the token budget.
private enum Buffers {
    case compact, balanced, fast
    var chunk: Int {
        switch self {
        case .compact: return 128
        case .balanced: return 256
        case .fast: return 2048
        }
    }
    // Quantized attention computes scores for a chunk against all preceding
    // positions. Bound that workspace even with the largest buffer preset.
    func chunk(for count: Int) -> Int {
        guard count > shortWindow else { return chunk }
        let maximum = self == .compact ? 8_388_608 : 16_777_216
        return min(chunk, maximum / count)
    }
    var cacheMiB: Int {
        switch self {
        case .compact: return 16
        case .balanced: return 32
        case .fast: return 256
        }
    }
}
private func generate(_ request: Request, _ model: Qwen35Model, _ buffers: Buffers, _ pending: inout Turn?) throws {
    guard (0...Int(Int32.max)).contains(request.id), !request.prompt.isEmpty,
        request.limit > 0, request.limit <= 1024,
        request.prompt.count + request.limit <= context,
        request.chatCheckpoint == nil || (request.toolContext != nil &&
            (0...request.prompt.count).contains(request.chatCheckpoint ?? -1)),
        request.prompt.allSatisfy({ (0...248069).contains($0) })
    else { throw EngineError.invalid }
    // Quantize only attention, independently of the downloaded weights.
    // Preserve the original arithmetic on ordinary edits. Never mix two
    // precisions in a reused prefix.
    let size = request.prompt.count + request.limit
    let bits = size <= shortWindow ? 16 : (size <= 131072 ? 8 : 4)
    let chunk = buffers.chunk(for: size)
    let settings = GenerateParameters(
        maxTokens: request.limit, temperature: 0, prefill: .init(stepSize: chunk))
    let resume = request.toolContext == .continue && pending?.bits == bits
        ? pending?.resume(request.prompt) : nil
    var checkpoint = resume != nil ? pending?.checkpoint : nil
    pending = nil
    let reused = resume?.0 ?? 0
    let cache = try resume?.1 ?? model.newCache(parameters: settings).map { layer -> KVCache in
        if bits < 16 && layer is KVCacheSimple {
            return QuantizedKVCache(groupSize: 64, bits: bits)
        }
        return layer
    }
    var text = LMInput.Text(tokens: MLXArray(Array(request.prompt.dropFirst(reused))))
    var reported = reused
    // Use the same chunk boundaries as Qwen35Model.prepare. Save the last
    // boundary before the final instruction and re-evaluate any changed tail.
    if request.toolContext != nil || size > shortWindow, text.tokens.size > chunk, request.prompt.count >= 1024 {
        // Prefer the stable tool block on short chats. A suggested
        // position only affects where to save, never whether to resume.
        let tail = request.prompt.count - 128
        let anchor = request.chatCheckpoint ?? 0
        let target = anchor >= 1024 && request.prompt.count <= shortWindow ? min(tail, anchor) : tail
        let stride = settings.prefill.chunkLength(forChunking: text.tokens.size - 1)!
        let processed = try settings.prefill.forEachChunk(total: text.tokens.size) { range in
            _ = model(text[.newAxis, range], cache: cache, state: nil)
            asyncEval(cache)
            let position = reused + range.upperBound
            let left = target - position
            if size > shortWindow && position - reported >= 2048 {
                eval(cache)
                do { try emit(["id": request.id, "processed": position]) } catch { exit(1) }
                reported = position
            }
            if request.toolContext != nil && position >= 768 && left >= 0 && left < stride {
                checkpoint = Checkpoint(count: position, layers: Checkpoint.copyRecurrent(cache))
            }
        }
        eval(cache)
        text = text[processed...]
    }
    var iterator = try TokenIterator(
        input: LMInput(text: text), model: model, cache: cache, parameters: settings)
    var ids = [Int]()
    var stop = "limit"
    var complete = false
    while let token = iterator.next() {
        if token == endOfTurn || token == endOfText {
            complete = token == endOfTurn
            stop = "eos"
            break
        }
        guard (0...248069).contains(token) else { throw EngineError.invalid }
        ids.append(token)
        if size > shortWindow && ids.count.isMultiple(of: 16) {
            try emit(["id": request.id, "processed": request.prompt.count + ids.count])
        }
        if ids.count >= 384 && ids.count.isMultiple(of: 128),
            ids.suffix(128).elementsEqual(ids.dropLast(128).suffix(128)),
            ids.suffix(128).elementsEqual(ids.dropLast(256).suffix(128)) {
            stop = "repeat"
            break
        }
    }
    // The pinned TokenIterator steps through the returned token before yielding
    // it, including the end marker. Verify the live position before retaining it.
    let call = ids.first == 248058 && ids.last == 248059
    if request.toolContext != nil, complete, !ids.isEmpty,
        call || (request.chatCheckpoint != nil && checkpoint != nil) {
        let prefix = request.prompt + ids.map { Int32($0) } + [Int32(endOfTurn)]
        let attention = cache.filter { !($0 is MambaCache) }
        if !attention.isEmpty, attention.allSatisfy({ $0.offset == prefix.count }) {
            pending = Turn(bits: bits, prefix: prefix, cache: cache, checkpoint: checkpoint)
        }
    }
    try emit(["id": request.id, "tokens": ids, "stop": stop, "cachedTokens": reused])
}
private func run(_ folder: URL, _ buffers: Buffers) throws {
    let data = try Data(contentsOf: folder.appendingPathComponent("config.json"))
    let decoder = JSONDecoder()
    let root = try JSONSerialization.jsonObject(with: data) as? [String: Any]
    guard let text = root?["text_config"] as? [String: Any],
        let window = text["max_position_embeddings"] as? Int, window >= context
    else { throw EngineError.invalid }
    let base = try decoder.decode(BaseConfiguration.self, from: data)
    let model = try Qwen35Model(decoder.decode(Qwen35Configuration.self, from: data))
    guard model.vocabularySize == 248320 else { throw EngineError.invalid }
    try loadWeights(modelDirectory: folder, model: model,
                    perLayerQuantization: base.perLayerQuantization)
    try model.prepare()
    Memory.cacheLimit = buffers.cacheMiB * 1024 * 1024
    try emit(["ready": true, "context": context, "backend": "mlx", "toolContext": true, "chatContext": true])
    var pending: Turn?
    while let line = readLine() {
        try autoreleasepool {
            guard line.utf8.count <= 2 * 1024 * 1024 else { throw EngineError.invalid }
            let request = try decoder.decode(Request.self, from: Data(line.utf8))
            try generate(request, model, buffers, &pending)
        }
    }
}

do {
    let args = CommandLine.arguments
    guard args.count == 2 || args.count == 3 else { throw EngineError.invalid }
    let buffers: Buffers
    if args.count == 2 { buffers = .balanced }
    else if args[2] == "--compact" { buffers = .compact }
    else if args[2] == "--fast" { buffers = .fast }
    else { throw EngineError.invalid }
    try run(URL(fileURLWithPath: args[1], isDirectory: true), buffers)
} catch {
    // Never log the prompt, model path or reply.
    FileHandle.standardError.write(Data("On-device generation failed.\n".utf8))
    exit(1)
}
