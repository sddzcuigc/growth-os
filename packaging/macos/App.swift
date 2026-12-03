import AppKit
import WebKit

final class ForestApp: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKDownloadDelegate, WKUIDelegate {
    private let address = "http://127.0.0.1:8787"
    private var window: NSWindow!
    private var web: WKWebView!
    private var server: Process?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let frame = NSRect(x: 0, y: 0, width: 1200, height: 810)
        window = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "成长 OS · 森林"
        window.setFrameAutosaveName("GrowthForestWindow")
        window.center()
        window.minSize = NSSize(width: 400, height: 540)
        web = WKWebView(frame: frame)
        web.navigationDelegate = self
        web.uiDelegate = self
        window.contentView = web
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        launchServer()
    }

    private func launchServer() {
        guard let url = Bundle.main.url(forAuxiliaryExecutable: "forest-server") else { return fail() }
        let process = Process()
        process.executableURL = url
        process.arguments = ["-serve"]
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        do { try process.run(); server = process } catch { return fail() }
        waitUntilReady(50)
    }

    private func waitUntilReady(_ retries: Int) {
        if retries == 0 { return fail() }
        let request = URLRequest(url: URL(string: address + "/forest-launcher-health")!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 0.4)
        URLSession.shared.dataTask(with: request) { data, _, _ in
            DispatchQueue.main.async {
                if data.flatMap({ String(data: $0, encoding: .utf8) }) == "growth-forest-offline-v29.0.1" {
                    self.web.load(URLRequest(url: URL(string: self.address + "/forest/")!))
                } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.waitUntilReady(retries - 1) }
                }
            }
        }.resume()
    }

    private func fail() {
        let alert = NSAlert()
        alert.messageText = "无法启动成长森林"
        alert.informativeText = "请检查 8787 端口是否被其他程序占用，然后重新打开。"
        alert.runModal()
        NSApp.terminate(nil)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if action.shouldPerformDownload && url?.scheme == "blob" { decisionHandler(.download); return }
        let allowed = url?.scheme == "http" && url?.host == "127.0.0.1" && url?.port == 8787
        decisionHandler(allowed ? .allow : .cancel)
        if !allowed, action.navigationType == .linkActivated, let url, ["https", "http"].contains(url.scheme ?? "") {
            NSWorkspace.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.url : nil) }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.urls : nil) }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) {
        if server?.isRunning == true { server?.terminate() }
    }
}

let app = NSApplication.shared
let delegate = ForestApp()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
