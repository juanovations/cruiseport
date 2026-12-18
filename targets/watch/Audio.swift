import AVFoundation
import Foundation

/// Records voice messages with the Apple Watch microphone (AAC .m4a, up to 60 seconds).
@MainActor
final class VoiceRecorder: NSObject, ObservableObject {
    @Published private(set) var isRecording = false
    @Published private(set) var seconds = 0
    static let maxSeconds: TimeInterval = 60

    private var recorder: AVAudioRecorder?
    private var timer: Timer?
    private let fileURL = FileManager.default.temporaryDirectory.appendingPathComponent("cruiseport-voice-message.m4a")

    /// Starts recording. Returns a message to show if the microphone isn't available.
    func start() async -> String? {
        Speaker.shared.stop()
        let granted = await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in
            AVAudioApplication.requestRecordPermission { c.resume(returning: $0) }
        }
        guard granted else {
            return "Turn on the microphone for Cruiseport: on your iPhone open the Watch app > Privacy > Microphone."
        }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .default)
            try session.setActive(true)
            try? FileManager.default.removeItem(at: fileURL)
            let settings: [String: Any] = [
                AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
                AVSampleRateKey: 22_050,
                AVNumberOfChannelsKey: 1,
                AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
            ]
            let r = try AVAudioRecorder(url: fileURL, settings: settings)
            guard r.record(forDuration: Self.maxSeconds) else { return "The microphone couldn’t start. Try again." }
            recorder = r
            seconds = 0
            isRecording = true
            timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
                Task { @MainActor in self?.tick() }
            }
            return nil
        } catch {
            return "The microphone couldn’t start. Try again."
        }
    }

    private func tick() {
        guard let r = recorder else { return }
        if r.isRecording { seconds = Int(r.currentTime) } else { timer?.invalidate() }
    }

    /// Stops and returns the recording and its length in seconds (nil if it was too short).
    func finish() -> (data: Data, seconds: Int)? {
        let length = max(seconds, Int(recorder?.currentTime ?? 0))
        recorder?.stop()
        cleanUp()
        guard length >= 1, let data = try? Data(contentsOf: fileURL), !data.isEmpty else { return nil }
        return (data, max(length, 1))
    }

    func cancel() {
        recorder?.stop()
        recorder?.deleteRecording()
        cleanUp()
    }

    private func cleanUp() {
        timer?.invalidate()
        timer = nil
        recorder = nil
        isRecording = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}

/// Plays voice greetings and voice messages through the Apple Watch speaker.
@MainActor
final class Speaker: NSObject, ObservableObject, AVAudioPlayerDelegate {
    static let shared = Speaker()
    @Published private(set) var playingID: String?
    @Published private(set) var loadingID: String?
    private var player: AVAudioPlayer?

    func toggle(id: String, load: @escaping () async throws -> Data) {
        if playingID == id { stop(); return }
        stop()
        loadingID = id
        Task {
            defer { if loadingID == id { loadingID = nil } }
            guard let data = try? await load() else { return }
            guard loadingID == id else { return }   // another clip was tapped meanwhile
            play(data, id: id)
        }
    }

    func toggle(id: String, url: URL) {
        toggle(id: id) { try await URLSession.shared.data(from: url).0 }
    }

    private func play(_ data: Data, id: String) {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default)
            try session.setActive(true)
            let p = try AVAudioPlayer(data: data)
            p.delegate = self
            p.volume = 1
            p.play()
            player = p
            playingID = id
        } catch {
            playingID = nil
        }
    }

    func stop() {
        player?.stop()
        player = nil
        playingID = nil
        loadingID = nil
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in
            self.playingID = nil
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }
}
