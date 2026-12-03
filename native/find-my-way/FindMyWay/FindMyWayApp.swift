import SwiftUI

@main
struct FindMyWayApp: App {
    var body: some Scene {
        WindowGroup {
            WayView().ignoresSafeArea(.container, edges: .bottom)
        }
    }
}
