// Host regression tests for the actual native implementation (Linux/WSL).
// Compile with -O2 -ffunction-sections -fdata-sections -Wl,--gc-sections -pthread,
// and add the SDK sysroot/usr/include as -idirafter for the NAPI declarations.
#ifndef __clang__
// GCC does not parse the OHOS-specific API availability annotations.
#define __availability__(...)
#endif
#include "../napi_init.cpp"
#include <cassert>
#include <iostream>

// These tests execute the core directly, without a JS runtime.
extern "C" void napi_module_register(napi_module *) {}
extern "C" napi_status napi_call_threadsafe_function(napi_threadsafe_function, void *, napi_threadsafe_function_call_mode) {
    return napi_closing;
}

int main() {
    uint32_t first = 0, count = 0;
    for (const char *invalid : {"bad/24", "999.1.1.1/24", "1.2.3.4/24.5", "1.2.3.4/024",
                                "1.2.3.4/+24", "01.2.3.4/24", "1.2.3.4/15", "1.2.3.4/24/1"}) {
        assert(!ParseCidr(invalid, first, count));
    }
    assert(ParseCidr("192.0.2.0/24", first, count) && count == 254);
    assert(ParseCidr("192.0.2.1/31", first, count) && count == 2);
    assert(ParseCidr("192.0.2.1/32", first, count) && count == 1);
    std::cout << "PASS native CIDR syntax, boundaries and scan cap\n";

    ScanJob dns;
    dns.host = ":"; dns.ports = {80, 443}; dns.generation = g_scanGeneration.load();
    ExecuteScan(nullptr, &dns);
    assert(dns.dnsFailed && dns.done == 0);
    for (const auto &result : dns.results) assert(result.error == kCancelled);
    std::cout << "PASS native DNS failures do not create closed-port results\n";

    int server = socket(AF_INET, SOCK_STREAM, 0);
    assert(server >= 0);
    sockaddr_in address{};
    address.sin_family = AF_INET; address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    assert(bind(server, reinterpret_cast<sockaddr *>(&address), sizeof(address)) == 0);
    assert(listen(server, 0) == 0);
    socklen_t length = sizeof(address);
    assert(getsockname(server, reinterpret_cast<sockaddr *>(&address), &length) == 0);
    // Fill the listener's accept backlog, making subsequent connects wait.
    int filler = socket(AF_INET, SOCK_STREAM, 0);
    assert(connect(filler, reinterpret_cast<sockaddr *>(&address), sizeof(address)) == 0);
    const int port = ntohs(address.sin_port);
    SweepJob sweep;
    sweep.firstHost = 0x7f000001; sweep.hostCount = 1; sweep.concurrency = 1;
    sweep.ports = {port, port, port, port, port, port}; sweep.timeoutMs = 5000;
    sweep.generation = g_scanGeneration.load();
    auto started = std::chrono::steady_clock::now();
    std::thread cancel([] { std::this_thread::sleep_for(std::chrono::milliseconds(60)); ++g_scanGeneration; });
    ExecuteSweep(nullptr, &sweep); cancel.join();
    auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - started).count();
    assert(elapsed < 500);
    assert(sweep.done == 0 && !sweep.results[0].completed && !sweep.results[0].online);
    close(filler); close(server);
    std::cout << "PASS native in-flight cancellation: " << elapsed << " ms; incomplete host excluded\n";

    SweepJob stopped;
    stopped.firstHost = 0x7f000001; stopped.hostCount = 254; stopped.ports = {80};
    stopped.generation = g_scanGeneration.load() - 1;
    ExecuteSweep(nullptr, &stopped);
    assert(stopped.done == 0);
    for (const auto &result : stopped.results) assert(!result.completed && !result.online);
    std::cout << "PASS cancelled-before-start sweep has no completed or offline hosts\n";
}
