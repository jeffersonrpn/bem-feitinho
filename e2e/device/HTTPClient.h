// Replaces assistente/testes/logica/simulado/HTTPClient.h: the same interface,
// but each request goes to the site running on this computer.
#pragma once
#include <arpa/inet.h>
#include <sys/socket.h>
#include <unistd.h>
#include "Arduino.h"
#include "WiFiClientSecure.h"

inline std::string lostReplies;            // the site answers "GET", "POST" or "all", but the device never hears it
inline std::vector<std::string> requests;  // "POST /path 201"

class HTTPClient {
  std::string path, headers, contentType, body;

  static std::string exchange(const std::string& message) {
    sockaddr_in site{};
    site.sin_family = AF_INET;
    site.sin_port = htons(atoi(getenv("SITE_PORT")));
    inet_pton(AF_INET, "127.0.0.1", &site.sin_addr);
    int s = socket(AF_INET, SOCK_STREAM, 0);
    std::string answer;
    if (connect(s, (sockaddr*)&site, sizeof(site)) == 0 &&
        send(s, message.data(), message.size(), 0) == (ssize_t)message.size()) {
      char part[4096];
      for (ssize_t n; (n = recv(s, part, sizeof(part), 0)) > 0;) answer.append(part, n);
    }
    close(s);
    return answer;
  }
  // HTTP/1.0, so that the answer is never sent in chunks
  int request(const std::string& method, const std::string& content) {
    std::string answer = exchange(method + " " + path + " HTTP/1.0\r\nHost: 127.0.0.1\r\n" + headers +
                                  "Content-Length: " + std::to_string(content.size()) + "\r\n\r\n" + content);
    size_t end = answer.find("\r\n\r\n");
    if (end == std::string::npos) return -1;
    std::string head = answer.substr(0, end);
    int status = atoi(head.c_str() + head.find(' '));
    requests.push_back(method + " " + path + " " + std::to_string(status));
    if (lostReplies == method || lostReplies == "all") return -11;
    for (char& c : head) c = tolower(c);
    size_t type = head.find("content-type: ");
    if (type != std::string::npos) contentType = head.substr(type + 14, head.find("\r\n", type) - type - 14);
    body = answer.substr(end + 4);
    return status;
  }

 public:
  void setReuse(bool) {}
  void setConnectTimeout(int) {}
  void setTimeout(int) {}
  void collectHeaders(const char**, int) {}
  bool begin(WiFiClientSecure&, const String& url) {
    assert(url.v.rfind("https://", 0) == 0);
    path = url.v.substr(url.v.find('/', 8));
    return true;
  }
  void addHeader(const String& name, const String& value) { headers += name.v + ": " + value.v + "\r\n"; }
  int POST(const String& content) { return request("POST", content.v); }
  int GET() { return request("GET", ""); }
  String header(const char*) { return String(contentType); }
  String getString() { return String(body); }
  void end() {}
};
