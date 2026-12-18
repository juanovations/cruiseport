import SwiftUI
import WatchKit

struct Pair: Identifiable, Hashable {
    let man: Profile
    let woman: Profile
    var suggestedBy: String?
    var id: String { man.id + "~" + woman.id }
}

/// Cruises: vote Port em or Cruise em on a woman + man couple, like the iPhone app.
struct CruisesView: View {
    @EnvironmentObject private var api: API
    @State private var queue: [Pair] = []
    @State private var people: [String: Profile] = [:]
    @State private var tallies: [String: (yes: Int, total: Int)] = [:]
    @State private var loading = true
    @State private var loadError: String?
    @State private var toastText: String?
    @State private var voting = false

    var body: some View {
        Group {
            if loading {
                ProgressView()
            } else if let loadError {
                VStack(spacing: 8) {
                    Text(loadError).font(.footnote).multilineTextAlignment(.center)
                    Button("Try again") { Task { await load() } }
                }
            } else if let pair = queue.first {
                card(pair)
            } else {
                VStack(spacing: 8) {
                    Text("You’ve voted on every couple for now.").multilineTextAlignment(.center)
                    Button("Check again") { Task { await load() } }
                }
            }
        }
        .navigationTitle("Cruises")
        .toast($toastText)
        .task { await load() }
    }

    private func card(_ pair: Pair) -> some View {
        ScrollView {
            VStack(spacing: 8) {
                if let by = pair.suggestedBy, people[by] != nil {
                    Text("Suggested for you to vote on")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Color.cpPink)
                }
                HStack(alignment: .top, spacing: 8) {
                    person(pair.woman)
                    person(pair.man)
                }
                Text("Should \(pair.woman.name) and \(pair.man.name) date?")
                    .font(.footnote.weight(.semibold))
                    .multilineTextAlignment(.center)
                HStack(spacing: 8) {
                    Button { Task { await vote(pair, -1) } } label: {
                        VStack(spacing: 2) {
                            Image(systemName: "heart.slash.fill")
                            Text("Port em").font(.caption2)
                        }
                    }
                    .tint(.gray)
                    .accessibilityLabel("Port em: turn down this couple")
                    Button { Task { await vote(pair, 1) } } label: {
                        VStack(spacing: 2) {
                            Image(systemName: "heart.fill")
                            Text("Cruise em").font(.caption2)
                        }
                    }
                    .tint(.cpPink)
                    .accessibilityLabel("Cruise em: approve this couple")
                }
                .buttonStyle(.borderedProminent)
                .disabled(voting)
            }
        }
        .id(pair.id)
        .transition(.push(from: .trailing))
    }

    private func person(_ p: Profile) -> some View {
        VStack(spacing: 4) {
            FaceView(person: p, size: 64)
            Text("\(p.name), \(p.age)").font(.caption2.weight(.semibold)).lineLimit(1)
            VoiceGreetingButton(person: p)
        }
        .frame(maxWidth: .infinity)
    }

    private func load() async {
        loading = queue.isEmpty
        loadError = nil
        do {
            async let profiles = api.publicProfiles()
            async let mine = api.myVoteKeys()
            async let counts = api.tallies()
            async let suggested = api.suggestions()
            async let blocked = api.blockedIds()
            let (ps, voted, ts, sg, bl) = try await (profiles, mine, counts, suggested, blocked)
            let me = api.me
            people = Dictionary(uniqueKeysWithValues: ps.map { ($0.id, $0) })
            var t: [String: (yes: Int, total: Int)] = [:]
            for x in ts { t[x.man + "~" + x.woman] = (x.yes, x.total) }
            tallies = t
            let ok = ps.filter { $0.id != me && !bl.contains($0.id) }
            let men = ok.filter { $0.gender == "m" }, women = ok.filter { $0.gender == "w" }
            func fits(_ a: Profile, _ b: Profile) -> Bool { b.age >= a.min_age && b.age <= a.max_age }
            var out: [(Pair, Double)] = []
            for m in men {
                for w in women {
                    let key = m.id + "~" + w.id
                    guard !voted.contains(key), fits(m, w), fits(w, m) else { continue }
                    let rank = (sg[key] != nil ? -1000 : 0) + Double(t[key]?.total ?? 0) + Double.random(in: 0..<1)
                    out.append((Pair(man: m, woman: w, suggestedBy: sg[key]), rank))
                }
            }
            queue = out.sorted { $0.1 < $1.1 }.map(\.0)
        } catch {
            loadError = "Couldn’t load couples. Check your connection."
        }
        loading = false
    }

    private func vote(_ pair: Pair, _ value: Int) async {
        voting = true
        defer { voting = false }
        Speaker.shared.stop()
        do {
            try await api.vote(man: pair.man.id, woman: pair.woman.id, value: value)
        } catch {
            WKInterfaceDevice.current().play(.failure)
            toastText = "Your vote couldn’t be saved. Try again."
            return
        }
        WKInterfaceDevice.current().play(value == 1 ? .success : .directionDown)
        let before = tallies[pair.id] ?? (0, 0)
        let now = (yes: before.yes + (value == 1 ? 1 : 0), total: before.total + 1)
        tallies[pair.id] = now
        let names = "\(pair.woman.name) & \(pair.man.name)"
        var text = value == 1 ? "💗 Cruise em! You approved \(names)." : "💔 Port em! You turned down \(names)."
        if now.total > 1 {
            let agree = value == 1 ? now.yes : now.total - now.yes
            text += " \(agree) of \(now.total) agree"
            if !isCruise(yes: before.yes, total: before.total) && isCruise(yes: now.yes, total: now.total) { text += " — it’s a cruise!" }
        }
        toastText = text
        withAnimation { _ = queue.removeFirst() }
    }
}
