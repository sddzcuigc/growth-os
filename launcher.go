package main

import (
	"embed"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

//go:embed forest
var bundled embed.FS

const defaultAddress = "127.0.0.1:8787"
const identity = "growth-forest-offline-v29.0.1"

func main() {
	address := flag.String("listen", defaultAddress, "HTTP listener address")
	quiet := flag.Bool("serve", false, "serve without opening a browser")
	flag.Parse()
	if err := run(*address, *quiet); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(address string, serveOnly bool) error {
	host, _, err := net.SplitHostPort(address)
	if err != nil || host == "" {
		return fmt.Errorf("use a host and port, for example %s", defaultAddress)
	}
	page := "http://" + address + "/forest/"
	listener, err := net.Listen("tcp", address)
	if err != nil {
		if address == defaultAddress && !serveOnly && running(page) {
			return openBrowser(page)
		}
		return err
	}
	defer listener.Close()
	mux := http.NewServeMux()
	static, _ := fs.Sub(bundled, "forest")
	mux.Handle("/forest/", http.StripPrefix("/forest/", http.FileServer(http.FS(static))))
	mux.HandleFunc("/forest/runtime-config.js", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/javascript; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		fmt.Fprint(w, "window.FOREST_RUNTIME={offline:true,label:'"+platformName()+"'};")
	})
	mux.HandleFunc("/forest-launcher-health", func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprint(w, identity)
	})
	mux.HandleFunc("/{$}", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/forest/", http.StatusTemporaryRedirect)
	})
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		rHost, _, _ := net.SplitHostPort(r.Host)
		if !strings.EqualFold(rHost, host) && !(host == "127.0.0.1" && rHost == "localhost") && host != "0.0.0.0" {
			http.Error(w, "Invalid host", http.StatusBadRequest)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'")
		mux.ServeHTTP(w, r)
	})
	fmt.Println(page)
	if !serveOnly {
		if err := openBrowser(page); err != nil {
			fmt.Fprintln(os.Stderr, "Open the URL above in a browser:", err)
		}
	}
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
	return server.Serve(listener)
}

func running(page string) bool {
	client := http.Client{Timeout: time.Second}
	resp, err := client.Get(strings.TrimSuffix(page, "/forest/") + "/forest-launcher-health")
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 128))
	return err == nil && string(body) == identity
}

func platformName() string {
	switch runtime.GOOS {
	case "windows":
		return "Windows"
	case "darwin":
		return "macOS"
	default:
		return "HTML5"
	}
}

func openBrowser(url string) error {
	switch runtime.GOOS {
	case "darwin":
		return exec.Command("open", url).Start()
	case "windows":
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	case "linux":
		return exec.Command("xdg-open", url).Start()
	default:
		return errors.New("unsupported browser launcher")
	}
}
