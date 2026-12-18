import SwiftUI

@main
struct CruiseportWatchApp: App {
    @StateObject private var api = API.shared

    var body: some Scene {
        WindowGroup {
            Group {
                if api.session == nil {
                    SignInView()
                } else {
                    RootView()
                }
            }
            .environmentObject(api)
            .tint(.cpPink)
        }
    }
}

/// Swipe up and down (or turn the Digital Crown) between the three features.
struct RootView: View {
    @State private var page = 0

    var body: some View {
        TabView(selection: $page) {
            NavigationStack { CruisesView() }.tag(0)
            NavigationStack { DanceView() }.tag(1)
            NavigationStack { ChatsView() }.tag(2)
        }
        .tabViewStyle(.verticalPage)
    }
}

struct SignInView: View {
    @EnvironmentObject private var api: API
    @State private var email = ""
    @State private var code = ""
    @State private var codeSent = false
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                Text("Cruiseport")
                    .font(.title3.bold())
                    .foregroundStyle(Color.cpPink)
                if !codeSent {
                    Text("Sign in with the email you use in Cruiseport on your iPhone.")
                        .font(.footnote)
                        .multilineTextAlignment(.center)
                    TextField("Email", text: $email)
                        .textContentType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Button(busy ? "Sending…" : "Send code") { Task { await sendCode() } }
                        .disabled(busy || !email.contains("@"))
                } else {
                    Text("Enter the 6-digit code we emailed to \(email).")
                        .font(.footnote)
                        .multilineTextAlignment(.center)
                    TextField("Code", text: $code)
                        .textContentType(.oneTimeCode)
                    Button(busy ? "Checking…" : "Sign in") { Task { await verify() } }
                        .disabled(busy || code.filter(\.isNumber).count < 6)
                    Button("Use another email") { codeSent = false; code = ""; error = nil }
                        .font(.footnote)
                        .buttonStyle(.plain)
                        .foregroundStyle(.secondary)
                }
                if let error {
                    Text(error).font(.footnote).foregroundStyle(.red).multilineTextAlignment(.center)
                }
            }
        }
    }

    private func sendCode() async {
        busy = true; error = nil
        defer { busy = false }
        do {
            try await api.sendCode(email: email.trimmingCharacters(in: .whitespaces).lowercased())
            codeSent = true
        } catch {
            self.error = "No Cruiseport account uses that email yet. Sign up on your iPhone first, then try again."
        }
    }

    private func verify() async {
        busy = true; error = nil
        defer { busy = false }
        do {
            try await api.verify(email: email.trimmingCharacters(in: .whitespaces).lowercased(), code: code.filter(\.isNumber))
        } catch {
            self.error = "That code didn’t work. Check it and try again."
        }
    }
}

// MARK: - Shared pieces

/// A person's photo, or a colored square with their initial (pink for women, blue for men).
struct FaceView: View {
    let person: Profile
    var size: CGFloat = 60

    var body: some View {
        ZStack {
            LinearGradient(colors: person.gender == "w" ? [.cpPink, .cpPurple] : [.cpBlue, .cpTeal],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
            Text(person.initial).font(.system(size: size * 0.42, weight: .bold)).foregroundStyle(.white)
            if let url = person.photoURL {
                AsyncImage(url: url) { phase in
                    if let image = phase.image { image.resizable().scaledToFill() }
                }
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.22))
        .accessibilityLabel("Photo of \(person.name)")
    }
}

/// Plays a member's voice greeting through the watch speaker.
struct VoiceGreetingButton: View {
    let person: Profile
    @ObservedObject private var speaker = Speaker.shared

    var body: some View {
        if let url = person.voiceURL {
            let id = "greeting-\(person.id)"
            Button {
                speaker.toggle(id: id, url: url)
            } label: {
                Label(speaker.playingID == id ? "Stop" : (speaker.loadingID == id ? "…" : "Voice"),
                      systemImage: speaker.playingID == id ? "stop.fill" : "speaker.wave.2.fill")
                    .font(.caption2)
            }
            .buttonStyle(.bordered)
            .controlSize(.mini)
            .accessibilityLabel(speaker.playingID == id ? "Stop \(person.name)'s voice greeting" : "Play \(person.name)'s voice greeting")
        }
    }
}

/// A short message that fades after a few seconds.
struct Toast: ViewModifier {
    @Binding var text: String?
    func body(content: Content) -> some View {
        content.overlay(alignment: .top) {
            if let text {
                Text(text)
                    .font(.footnote.weight(.semibold))
                    .multilineTextAlignment(.center)
                    .padding(8)
                    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 12))
                    .transition(.opacity)
                    .task(id: text) {
                        try? await Task.sleep(for: .seconds(2.6))
                        withAnimation { self.text = nil }
                    }
            }
        }
    }
}

extension View {
    func toast(_ text: Binding<String?>) -> some View { modifier(Toast(text: text)) }
}
