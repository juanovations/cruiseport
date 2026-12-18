import SwiftUI
import WatchKit

/// Chats: your Top Cruises (couples the crowd cruised), each opening a private chat.
struct ChatsView: View {
    @EnvironmentObject private var api: API
    @State private var cruises: [TopCruise] = []
    @State private var loading = true
    @State private var error: String?
    @State private var confirmSignOut = false

    var body: some View {
        Group {
            if loading {
                ProgressView()
            } else if let error {
                VStack(spacing: 8) {
                    Text(error).font(.footnote).multilineTextAlignment(.center)
                    Button("Try again") { Task { await load() } }
                }
            } else if cruises.isEmpty {
                ScrollView {
                    Text("When at least 3 people vote on you and someone, and 60% or more choose Cruise em, they show up here and you can start talking.")
                        .font(.footnote)
                        .multilineTextAlignment(.center)
                }
            } else {
                List(cruises) { c in
                    NavigationLink(value: c.partner) {
                        HStack(spacing: 8) {
                            FaceView(person: c.partner, size: 36)
                            VStack(alignment: .leading, spacing: 0) {
                                Text(c.partner.name).font(.footnote.weight(.semibold))
                                Text("💗 \(c.yes)/\(c.total) Cruise em").font(.caption2).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Chats")
        .navigationDestination(for: Profile.self) { ChatView(partner: $0) }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { confirmSignOut = true } label: { Image(systemName: "person.crop.circle") }
                    .accessibilityLabel("Account")
            }
        }
        .confirmationDialog("Sign out of Cruiseport on this watch?", isPresented: $confirmSignOut) {
            Button("Sign out", role: .destructive) { api.signOut() }
        }
        .task { await load() }
        .refreshable { await load() }
    }

    private func load() async {
        error = nil
        do { cruises = try await api.topCruises() }
        catch { self.error = "Couldn’t load your Top Cruises. Check your connection." }
        loading = false
    }
}

/// One private chat: text by dictation, Scribble or keyboard, plus voice messages
/// recorded with the watch microphone and played through the watch speaker.
struct ChatView: View {
    let partner: Profile
    @EnvironmentObject private var api: API
    @StateObject private var recorder = VoiceRecorder()
    @ObservedObject private var speaker = Speaker.shared
    @Environment(\.dismiss) private var dismiss
    @State private var messages: [Message] = []
    @State private var draft = ""
    @State private var sending = false
    @State private var toastText: String?
    @State private var showSafety = false

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: 6) {
                    HStack(spacing: 6) {
                        FaceView(person: partner, size: 28)
                        Text("You’re cruised with \(partner.name)").font(.caption2).foregroundStyle(.secondary)
                        VoiceGreetingButton(person: partner)
                    }
                    if messages.isEmpty {
                        Text("Say hi to \(partner.name)!").font(.footnote).foregroundStyle(.secondary).padding(.vertical, 6)
                    }
                    ForEach(messages) { bubble($0).id($0.id) }
                    composer.id("composer")
                }
            }
            .onChange(of: messages.last?.id) { _, _ in
                withAnimation { proxy.scrollTo("composer", anchor: .bottom) }
            }
        }
        .navigationTitle(partner.name)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showSafety = true } label: { Image(systemName: "ellipsis") }
                    .accessibilityLabel("Uncruise, report or block")
            }
        }
        .confirmationDialog("\(partner.name)", isPresented: $showSafety) {
            Button("Uncruise") { Task { await safety("uncruise") } }
            Button("Report", role: .destructive) { Task { await safety("report") } }
            Button("Block", role: .destructive) { Task { await safety("block") } }
        }
        .toast($toastText)
        .task {
            // Poll for new messages while the chat is open.
            while !Task.isCancelled {
                await load()
                try? await Task.sleep(for: .seconds(4))
            }
        }
        .onDisappear {
            if recorder.isRecording { recorder.cancel() }
            speaker.stop()
        }
    }

    private var composer: some View {
        VStack(spacing: 6) {
            if recorder.isRecording {
                Label("Recording 0:\(String(format: "%02d", recorder.seconds))", systemImage: "waveform")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.red)
                HStack {
                    Button("Cancel") { recorder.cancel() }
                    Button { Task { await sendVoice() } } label: { Label("Send", systemImage: "arrow.up.circle.fill") }
                        .tint(.cpPink)
                        .buttonStyle(.borderedProminent)
                }
            } else {
                TextField("Message", text: $draft)
                    .submitLabel(.send)
                    .onSubmit { Task { await sendText() } }
                HStack {
                    Button { Task { await startRecording() } } label: { Label("Voice", systemImage: "mic.fill") }
                        .accessibilityLabel("Record a voice message")
                    Button { Task { await sendText() } } label: { Image(systemName: "arrow.up.circle.fill") }
                        .tint(.cpPink)
                        .buttonStyle(.borderedProminent)
                        .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        .accessibilityLabel("Send message")
                }
            }
        }
        .disabled(sending)
        .padding(.top, 4)
    }

    @ViewBuilder
    private func bubble(_ m: Message) -> some View {
        let mine = m.sender == api.me
        HStack {
            if mine { Spacer(minLength: 16) }
            Group {
                if let path = m.voice_path {
                    let id = "msg-\(m.id)"
                    Button {
                        speaker.toggle(id: id) { try await api.downloadVoiceMessage(path) }
                    } label: {
                        Label(speaker.playingID == id ? "Stop" : (speaker.loadingID == id ? "Loading…" : voiceLabel(m.body)),
                              systemImage: speaker.playingID == id ? "stop.fill" : "play.fill")
                            .font(.footnote)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(speaker.playingID == id ? "Stop voice message" : "Play voice message")
                } else {
                    Text(m.body).font(.footnote)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(mine ? Color.cpPink : Color.gray.opacity(0.3), in: RoundedRectangle(cornerRadius: 14))
            .foregroundStyle(.white)
            if !mine { Spacer(minLength: 16) }
        }
    }

    private func voiceLabel(_ body: String) -> String {
        if let r = body.range(of: #"\(\d+:\d{2}\)"#, options: .regularExpression) {
            return "Voice " + body[r].dropFirst().dropLast()
        }
        return "Voice message"
    }

    private func load() async {
        if let list = try? await api.messages(with: partner.id), list != messages { messages = list }
    }

    private func sendText() async {
        let body = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !body.isEmpty else { return }
        sending = true
        defer { sending = false }
        do {
            try await api.sendMessage(to: partner.id, body: String(body.prefix(1000)))
            draft = ""
            WKInterfaceDevice.current().play(.click)
            await load()
        } catch {
            toastText = "Your message couldn’t be sent. Try again."
        }
    }

    private func startRecording() async {
        if let problem = await recorder.start() {
            toastText = problem
        } else {
            WKInterfaceDevice.current().play(.start)
        }
    }

    private func sendVoice() async {
        guard let clip = recorder.finish() else {
            toastText = "That was too short. Hold on a little longer."
            return
        }
        WKInterfaceDevice.current().play(.stop)
        sending = true
        defer { sending = false }
        do {
            let path = try await api.uploadVoiceMessage(clip.data, to: partner.id)
            let label = "🎤 Voice message (\(clip.seconds / 60):\(String(format: "%02d", clip.seconds % 60)))"
            try await api.sendMessage(to: partner.id, body: label, voicePath: path)
            await load()
        } catch {
            toastText = "Your voice message couldn’t be sent. Try again."
        }
    }

    private func safety(_ action: String) async {
        do {
            switch action {
            case "report":
                try await api.report(partner.id, reason: "Reported from Apple Watch")
                try await api.block(partner.id, kind: "block")
                toastText = "Thanks. \(partner.name) was reported and blocked."
            case "block":
                try await api.block(partner.id, kind: "block")
                toastText = "\(partner.name) is blocked."
            default:
                try await api.block(partner.id, kind: "uncruise")
                toastText = "You uncruised \(partner.name)."
            }
            try? await Task.sleep(for: .seconds(1.2))
            dismiss()
        } catch {
            toastText = "That didn’t work. Try again."
        }
    }
}
