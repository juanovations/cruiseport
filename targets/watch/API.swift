import Foundation
import Security

// MARK: - Models (match the Supabase tables in supabase/schema.sql)

struct Profile: Codable, Identifiable, Hashable {
    let id: String
    let name: String
    let age: Int
    let gender: String          // "w" or "m"
    let city: String?
    let photo_path: String?
    let video_path: String?
    let voice_path: String?
    let min_age: Int
    let max_age: Int

    var photoURL: URL? { API.publicURL("photos", photo_path) }
    var videoURL: URL? { API.publicURL("videos", video_path) }
    var voiceURL: URL? { API.publicURL("voices", voice_path) }
    var initial: String { String(name.prefix(1)).uppercased() }
}

struct Message: Codable, Identifiable, Hashable {
    let id: Int
    let sender: String
    let recipient: String
    let body: String
    let created_at: String
    let voice_path: String?
}

struct Tally: Codable { let man: String; let woman: String; let yes: Int; let total: Int }
struct TopCruise: Identifiable, Hashable { let partner: Profile; let yes: Int; let total: Int; var id: String { partner.id } }

struct AuthSession: Codable {
    var accessToken: String
    var refreshToken: String
    var expiresAt: Date
    var userId: String
}

struct APIError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

// MARK: - Session storage (Keychain, so the sign-in survives restarts)

enum Keychain {
    private static var base: [String: Any] { [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.clubbooks.cruiseport.watch",
        kSecAttrAccount as String: "supabase-session",
    ] }

    static func save(_ session: AuthSession?) {
        SecItemDelete(base as CFDictionary)
        guard let session, let data = try? JSONEncoder().encode(session) else { return }
        var add = base
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(add as CFDictionary, nil)
    }

    static func load() -> AuthSession? {
        var query = base
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(AuthSession.self, from: data)
    }
}

// MARK: - Supabase over plain HTTPS (Auth, PostgREST and Storage)

@MainActor
final class API: ObservableObject {
    static let shared = API()

    @Published private(set) var session: AuthSession? = Keychain.load()
    var me: String? { session?.userId }
    private var refreshing: Task<AuthSession, Error>?

    nonisolated static func publicURL(_ bucket: String, _ path: String?) -> URL? {
        guard let path, !path.isEmpty else { return nil }
        return Config.url.appendingPathComponent("storage/v1/object/public/\(bucket)/\(path)")
    }

    // ----- Sign in with the same email code as the iPhone app -----

    func sendCode(email: String) async throws {
        _ = try await send("POST", "auth/v1/otp", json: ["email": email, "create_user": false], auth: false)
    }

    func verify(email: String, code: String) async throws {
        let data = try await send("POST", "auth/v1/verify", json: ["type": "email", "email": email, "token": code], auth: false)
        _ = try adopt(data)
    }

    func signOut() {
        session = nil
        Keychain.save(nil)
    }

    private func adopt(_ data: Data) throws -> AuthSession {
        struct R: Decodable {
            struct U: Decodable { let id: String }
            let access_token: String
            let refresh_token: String
            let expires_in: Double
            let user: U
        }
        let r = try JSONDecoder().decode(R.self, from: data)
        let s = AuthSession(accessToken: r.access_token, refreshToken: r.refresh_token,
                            expiresAt: Date().addingTimeInterval(r.expires_in), userId: r.user.id)
        session = s
        Keychain.save(s)
        return s
    }

    private func validToken() async throws -> String {
        guard let s = session else { throw APIError(message: "Please sign in.") }
        if s.expiresAt.timeIntervalSinceNow > 60 { return s.accessToken }
        if let refreshing { return try await refreshing.value.accessToken }
        let task = Task { () throws -> AuthSession in
            let data = try await self.send("POST", "auth/v1/token", query: [URLQueryItem(name: "grant_type", value: "refresh_token")],
                                           json: ["refresh_token": s.refreshToken], auth: false)
            return try self.adopt(data)
        }
        refreshing = task
        defer { refreshing = nil }
        do { return try await task.value.accessToken }
        catch { signOut(); throw APIError(message: "Please sign in again.") }
    }

    @discardableResult
    private func send(_ method: String, _ path: String, query: [URLQueryItem] = [], json: Any? = nil,
                      body: Data? = nil, contentType: String? = nil, headers: [String: String] = [:],
                      auth: Bool = true) async throws -> Data {
        var comps = URLComponents(url: Config.url.appendingPathComponent(path), resolvingAgainstBaseURL: false)!
        if !query.isEmpty { comps.queryItems = query }
        var req = URLRequest(url: comps.url!)
        req.httpMethod = method
        req.timeoutInterval = 30
        req.setValue(Config.anonKey, forHTTPHeaderField: "apikey")
        if auth {
            let token = try await validToken()
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let json {
            req.httpBody = try JSONSerialization.data(withJSONObject: json)
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        } else if let body {
            req.httpBody = body
            req.setValue(contentType ?? "application/octet-stream", forHTTPHeaderField: "Content-Type")
        }
        for (k, v) in headers { req.setValue(v, forHTTPHeaderField: k) }
        let (data, resp) = try await URLSession.shared.data(for: req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(code) else {
            let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            let msg = (obj?["msg"] ?? obj?["message"] ?? obj?["error_description"]) as? String
            throw APIError(message: msg ?? "Something went wrong (\(code)). Try again.")
        }
        return data
    }

    private func get<T: Decodable>(_ table: String, _ query: [String: String]) async throws -> T {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        return try JSONDecoder().decode(T.self, from: try await send("GET", "rest/v1/\(table)", query: items))
    }

    private func insert(_ table: String, _ row: [String: Any], upsert: Bool = false) async throws {
        let prefer = upsert ? "resolution=merge-duplicates,return=minimal" : "return=minimal"
        try await send("POST", "rest/v1/\(table)", json: row, headers: ["Prefer": prefer])
    }

    // ----- People, votes and cruises -----

    private static let profileFields = "id,name,age,gender,city,photo_path,video_path,voice_path,min_age,max_age"

    func publicProfiles() async throws -> [Profile] {
        try await get("profiles", ["select": Self.profileFields, "is_public": "eq.true", "limit": "500"])
    }

    func blockedIds() async throws -> Set<String> {
        guard let me else { return [] }
        struct B: Decodable { let blocked: String }
        let rows: [B] = try await get("blocks", ["select": "blocked", "blocker": "eq.\(me)"])
        return Set(rows.map(\.blocked))
    }

    func myVoteKeys() async throws -> Set<String> {
        guard let me else { return [] }
        struct V: Decodable { let man: String; let woman: String }
        let rows: [V] = try await get("votes", ["select": "man,woman", "voter": "eq.\(me)"])
        return Set(rows.map { $0.man + "~" + $0.woman })
    }

    func tallies() async throws -> [Tally] {
        try JSONDecoder().decode([Tally].self, from: try await send("POST", "rest/v1/rpc/couple_tallies", json: [String: Any]()))
    }

    /// Couples other members sent out ("Suggested for you to vote on"), newest first: key -> suggester id.
    func suggestions() async throws -> [String: String] {
        struct S: Decodable { let man: String; let woman: String; let by_user: String }
        let rows: [S] = try await get("suggestions", ["select": "man,woman,by_user", "order": "created_at.desc", "limit": "200"])
        var out: [String: String] = [:]
        for r in rows where r.by_user != me { out[r.man + "~" + r.woman] = out[r.man + "~" + r.woman] ?? r.by_user }
        return out
    }

    /// value: 1 = Cruise em, -1 = Port em
    func vote(man: String, woman: String, value: Int) async throws {
        guard let me else { throw APIError(message: "Please sign in.") }
        try await insert("votes", ["voter": me, "man": man, "woman": woman, "value": value], upsert: true)
    }

    /// Send a woman + man couple out for everyone to vote on (Dancing Cruises).
    func sendCruise(woman: Profile, man: Profile) async throws {
        guard let me else { throw APIError(message: "Please sign in.") }
        guard woman.gender == "w", man.gender == "m" else { throw APIError(message: "A cruise is always one woman and one man.") }
        try await insert("suggestions", ["by_user": me, "man": man.id, "woman": woman.id, "to_all": true])
    }

    /// My couples the crowd cruised, best first, without people I blocked.
    func topCruises() async throws -> [TopCruise] {
        guard let me else { return [] }
        async let t = tallies()
        async let b = blockedIds()
        let (rows, blocked) = try await (t, b)
        var best: [String: (Int, Int)] = [:]
        for r in rows {
            let partner = r.man == me ? r.woman : (r.woman == me ? r.man : nil)
            guard let partner, !blocked.contains(partner), isCruise(yes: r.yes, total: r.total) else { continue }
            best[partner] = (r.yes, r.total)
        }
        guard !best.isEmpty else { return [] }
        let ids = best.keys.joined(separator: ",")
        let people: [Profile] = try await get("profiles", ["select": Self.profileFields, "id": "in.(\(ids))"])
        return people.compactMap { p in best[p.id].map { TopCruise(partner: p, yes: $0.0, total: $0.1) } }
            .sorted { Double($0.yes) / Double($0.total) > Double($1.yes) / Double($1.total) }
    }

    // ----- Chats -----

    func messages(with partner: String) async throws -> [Message] {
        guard let me else { return [] }
        return try await get("messages", [
            "select": "id,sender,recipient,body,created_at,voice_path",
            "or": "(and(sender.eq.\(me),recipient.eq.\(partner)),and(sender.eq.\(partner),recipient.eq.\(me)))",
            "order": "created_at.asc",
            "limit": "200",
        ])
    }

    func sendMessage(to partner: String, body: String, voicePath: String? = nil) async throws {
        guard let me else { throw APIError(message: "Please sign in.") }
        var row: [String: Any] = ["sender": me, "recipient": partner, "body": body]
        if let voicePath { row["voice_path"] = voicePath }
        try await insert("messages", row)
    }

    /// Voice messages go in the private "voicemsgs" bucket at <sender>/<recipient>/<id>.m4a,
    /// readable only by those two people (see supabase/watch-voice-messages.sql).
    func uploadVoiceMessage(_ audio: Data, to partner: String) async throws -> String {
        guard let me else { throw APIError(message: "Please sign in.") }
        let path = "\(me)/\(partner)/\(UUID().uuidString.lowercased()).m4a"
        try await send("POST", "storage/v1/object/voicemsgs/\(path)", body: audio, contentType: "audio/mp4")
        return path
    }

    func downloadVoiceMessage(_ path: String) async throws -> Data {
        try await send("GET", "storage/v1/object/voicemsgs/\(path)")
    }

    func block(_ partner: String, kind: String) async throws {
        guard let me else { return }
        try await insert("blocks", ["blocker": me, "blocked": partner, "kind": kind], upsert: true)
    }

    func report(_ partner: String, reason: String) async throws {
        guard let me else { return }
        try await insert("reports", ["reporter": me, "reported": partner, "reason": reason])
    }
}
