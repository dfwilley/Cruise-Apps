import XCTest
@testable import FindMyWay

final class FindMyWayTests: XCTestCase {
    let root = Bundle.main.resourceURL!.standardizedFileURL

    func testScreensAndShipLayoutsAreInsideTheApp() throws {
        for f in ["find-my-way/index.html", "find-my-way/app.js", "find-my-way/ship.js", "find-my-way/style.css"] {
            XCTAssertTrue(FileManager.default.fileExists(atPath: root.appendingPathComponent(f).path), f)
        }
    }

    func testSchemeHandlerServesBundleFilesOnly() {
        XCTAssertNotNil(BundleSchemeHandler.file(for: URL(string: "fw://localhost/find-my-way/index.html")!, in: root))
        XCTAssertNil(BundleSchemeHandler.file(for: URL(string: "fw://localhost/../../etc/hosts")!, in: root), "cannot escape the bundle")
        XCTAssertEqual(BundleSchemeHandler.file(for: URL(string: "fw://localhost/find-my-way/")!, in: root)?.lastPathComponent, "index.html")
    }

    func testOnlyFindMyWayStaysInsideTheApp() {
        XCTAssertNil(WayController.outsideURL(for: URL(string: "fw://localhost/find-my-way/index.html")!))
        XCTAssertEqual(WayController.outsideURL(for: URL(string: "fw://localhost/port-guide/")!)?.absoluteString,
                       "https://dfwilley.github.io/Cruise-Apps/port-guide/")
        XCTAssertEqual(WayController.outsideURL(for: URL(string: "https://www.openstreetmap.org/")!)?.host, "www.openstreetmap.org")
    }
}
