import SwiftUI

/// The same Supabase project the iPhone app uses. The publishable key is meant to be public;
/// every table is protected by row-level security on the server.
enum Config {
    static let url = URL(string: "https://czcivyccudwpwcsxhopk.supabase.co")!
    static let anonKey = "sb_publishable_KrJEMjKrmpCsRykY_z9l4w_AUg-lV5n"
}

extension Color {
    static let cpPink = Color(red: 0.84, green: 0.09, blue: 0.56)
    static let cpPurple = Color(red: 0.54, green: 0.12, blue: 0.69)
    static let cpBlue = Color(red: 0.12, green: 0.44, blue: 0.82)
    static let cpTeal = Color(red: 0.08, green: 0.64, blue: 0.64)
}

/// A couple is a "cruise" once 3+ people vote and 60%+ choose Cruise em (same rule as the iPhone app).
func isCruise(yes: Int, total: Int) -> Bool { total >= 3 && Double(yes) / Double(total) >= 0.6 }
