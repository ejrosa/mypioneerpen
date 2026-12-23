import Foundation
import Capacitor

// Reads the Premium flag As You Go writes for companion apps.
// Same keys Meeting Timers uses:
//   ayg.premium.active     Bool
//   ayg.premium.expiresAt  Double, unix milliseconds, 0 = no known end
@objc(PremiumStatusPlugin)
public class PremiumStatusPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PremiumStatusPlugin"
    public let jsName = "PremiumStatus"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]

    static let appGroup = "group.com.ejrosa.asyougo"
    static let premiumActiveKey = "ayg.premium.active"
    static let premiumExpiresKey = "ayg.premium.expiresAt"

    @objc func status(_ call: CAPPluginCall) {
        call.resolve(Self.readPremium())
    }

    static func readPremium() -> [String: Any] {
        guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup) != nil,
              let defaults = UserDefaults(suiteName: appGroup) else {
            return [
                "known": false,
                "premium": false,
                "expiresAt": 0,
                "source": "ios-app-group-missing"
            ]
        }
        let active = defaults.bool(forKey: premiumActiveKey)
        let expires = defaults.double(forKey: premiumExpiresKey)
        let now = Date().timeIntervalSince1970 * 1000
        let premium = active && (expires <= 0 || expires > now)
        return [
            "known": true,
            "premium": premium,
            "expiresAt": expires,
            "source": "ios-app-group"
        ]
    }
}
