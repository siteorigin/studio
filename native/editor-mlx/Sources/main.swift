// Inference only. Studio supplies the already templated tokens and owns the tool protocol.

import Foundation
import MLX
import MLXLLM
import MLXLMCommon

private let context = 24576
private let endOfText = 248044, endOfTurn = 248046
private struct Request: Decodable {
    let id: Int
    let prompt: [Int32]
    let limit: Int
    enum ToolContext: String, Decodable { case start, `continue` }
    let toolContext: ToolContext?
}
// Attention can drop a suffix, but Gated DeltaNet cannot. Keep one earlier
// set of recurrent states. Both positions share the same attention buffers.
private struct Checkpoint {
    let count: Int
    let layers: [KVCache]

    func restore(from end: Int) -> Bool {
        for layer in layers where !(layer is MambaCache) {
            guard layer.offset == end, layer.trim(end - count) == end - count,
                layer.offset == count else { return false }
        }
        return true
    }
}

private struct Turn {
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
            return (checkpoint.count, checkpoint.layers)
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
        request.prompt.allSatisfy({ (0...248069).contains($0) })
    else { throw EngineError.invalid }
    let settings = GenerateParameters(
        maxTokens: request.limit, temperature: 0, prefill: .init(stepSize: buffers.chunk))
    let resume = request.toolContext == .continue ? pending?.resume(request.prompt) : nil
    pending = nil
    let reused = resume?.0 ?? 0
    let cache = try resume?.1 ?? model.newCache(parameters: settings)
    var text = LMInput.Text(tokens: MLXArray(Array(request.prompt.dropFirst(reused))))
    var checkpoint: Checkpoint?
    // Use the same chunk boundaries as Qwen35Model.prepare. Save the last
    // boundary before the final instruction and re-evaluate any changed tail.
    if request.toolContext != nil, text.tokens.size > buffers.chunk, request.prompt.count >= 1024 {
        let stride = settings.prefill.chunkLength(forChunking: text.tokens.size - 1)!
        let processed = try settings.prefill.forEachChunk(total: text.tokens.size) { range in
            _ = model(text[.newAxis, range], cache: cache, state: nil)
            asyncEval(cache)
            let position = reused + range.upperBound
            let left = request.prompt.count - position
            if position >= 768 && left >= 128 && left < 128 + stride {
                checkpoint = Checkpoint(count: position, layers: cache.map {
                    $0 is MambaCache ? $0.copy() : $0
                })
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
        if ids.count >= 384 && ids.count.isMultiple(of: 128),
            ids.suffix(128).elementsEqual(ids.dropLast(128).suffix(128)),
            ids.suffix(128).elementsEqual(ids.dropLast(256).suffix(128)) {
            stop = "repeat"
            break
        }
    }
    // The pinned TokenIterator steps through the returned token before yielding
    // it, including the end marker. Verify the live position before retaining it.
    if request.toolContext != nil, complete, ids.first == 248058, ids.last == 248059 {
        let prefix = request.prompt + ids.map { Int32($0) } + [Int32(endOfTurn)]
        let attention = cache.compactMap { $0 as? KVCacheSimple }
        if !attention.isEmpty, attention.allSatisfy({ $0.offset == prefix.count }) {
            pending = Turn(prefix: prefix, cache: cache, checkpoint: checkpoint)
        }
    }
    try emit(["id": request.id, "tokens": ids, "stop": stop, "cachedTokens": reused])
}
private func run(_ folder: URL, _ buffers: Buffers) throws {
    let data = try Data(contentsOf: folder.appendingPathComponent("config.json"))
    let decoder = JSONDecoder()
    let base = try decoder.decode(BaseConfiguration.self, from: data)
    let model = try Qwen35Model(decoder.decode(Qwen35Configuration.self, from: data))
    guard model.vocabularySize == 248320 else { throw EngineError.invalid }
    try loadWeights(modelDirectory: folder, model: model,
                    perLayerQuantization: base.perLayerQuantization)
    try model.prepare()
    Memory.cacheLimit = buffers.cacheMiB * 1024 * 1024
    try emit(["ready": true, "context": context, "backend": "mlx", "toolContext": true])
    var pending: Turn?
    while let line = readLine() {
        try autoreleasepool {
            guard line.utf8.count <= 1048576 else { throw EngineError.invalid }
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
