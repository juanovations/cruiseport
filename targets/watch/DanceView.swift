import AVFoundation
import AVKit
import SwiftUI
import WatchKit

/// Dancing Cruises: pick a woman and a man, watch their dance videos, then "Cruise us up!"
struct DanceView: View {
    @EnvironmentObject private var api: API
    @State private var women: [Profile] = []
    @State private var men: [Profile] = []
    @State private var woman: Profile?
    @State private var man: Profile?
    @State private var loading = true
    @State private var sending = false
    @State private var playing: Profile?
    @State private var toastText: String?

    var body: some View {
        Group {
            if loading {
                ProgressView()
            } else {
                List {
                    Section("Woman") { picker(women, selection: $woman) }
                    Section("Man") { picker(men, selection: $man) }
                    Section {
                        Button {
                            Task { await send() }
                        } label: {
                            Label(sending ? "Sending…" : "Cruise us up!", systemImage: "heart.fill")
                                .frame(maxWidth: .infinity)
                        }
                        .listItemTint(.cpPink)
                        .disabled(woman == nil || man == nil || sending)
                    } footer: {
                        Text("Sends the couple out for everyone to vote on.")
                    }
                }
            }
        }
        .navigationTitle("Dancing Cruises")
        .toast($toastText)
        .task { await load() }
        .sheet(item: $playing) { p in DanceVideoSheet(person: p) }
    }

    private func picker(_ list: [Profile], selection: Binding<Profile?>) -> some View {
        ForEach(list) { p in
            HStack(spacing: 8) {
                FaceView(person: p, size: 34)
                VStack(alignment: .leading, spacing: 0) {
                    Text(p.name).font(.footnote.weight(.semibold)).lineLimit(1)
                    Text("\(p.age)\(p.city.map { $0.isEmpty ? "" : " · \($0)" } ?? "")").font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer(minLength: 0)
                if p.videoURL != nil {
                    Button { playing = p } label: { Image(systemName: "play.circle.fill").font(.title3) }
                        .buttonStyle(.plain)
                        .foregroundStyle(Color.cpPink)
                        .accessibilityLabel("Watch \(p.name) dance")
                }
                if selection.wrappedValue?.id == p.id {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.cpPink)
                }
            }
            .contentShape(Rectangle())
            .onTapGesture { selection.wrappedValue = p }
            .accessibilityAddTraits(selection.wrappedValue?.id == p.id ? [.isButton, .isSelected] : .isButton)
        }
    }

    private func load() async {
        do {
            async let ps = api.publicProfiles()
            async let bl = api.blockedIds()
            let (all, blocked) = try await (ps, bl)
            let ok = all.filter { $0.id != api.me && !blocked.contains($0.id) }
            women = ok.filter { $0.gender == "w" }.sorted { ($0.videoURL != nil ? 0 : 1, $0.name) < ($1.videoURL != nil ? 0 : 1, $1.name) }
            men = ok.filter { $0.gender == "m" }.sorted { ($0.videoURL != nil ? 0 : 1, $0.name) < ($1.videoURL != nil ? 0 : 1, $1.name) }
        } catch {
            toastText = "Couldn’t load dancers. Check your connection."
        }
        loading = false
    }

    private func send() async {
        guard let woman, let man else { return }
        sending = true
        defer { sending = false }
        do {
            try await api.sendCruise(woman: woman, man: man)
            WKInterfaceDevice.current().play(.success)
            toastText = "Cruised! \(woman.name) & \(man.name) are out for votes."
            self.woman = nil
            self.man = nil
        } catch {
            WKInterfaceDevice.current().play(.failure)
            toastText = error.localizedDescription
        }
    }
}

/// Plays a member's dance video full screen, with sound through the watch speaker.
struct DanceVideoSheet: View {
    let person: Profile
    @State private var player: AVPlayer?

    var body: some View {
        Group {
            if let player {
                VideoPlayer(player: player)
            } else {
                ProgressView()
            }
        }
        .navigationTitle("\(person.name) dancing")
        .onAppear {
            Speaker.shared.stop()
            guard let url = person.videoURL else { return }
            try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
            let p = AVPlayer(url: url)
            player = p
            p.play()
        }
        .onDisappear { player?.pause() }
    }
}
