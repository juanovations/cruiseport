/** Cruiseport for Apple Watch: Cruises (voting), Dancing Cruises and Chats with voice messages.
 *  Built as a SwiftUI watchOS app that ships inside the iPhone app. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'watch',
  name: 'CruiseportWatch',
  displayName: 'Cruiseport',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/watch-icon.png',
  colors: {
    $accent: '#d6188f',
  },
  frameworks: ['SwiftUI', 'AVFoundation', 'AVKit', 'WatchKit'],
});
