
#pragma once

#include "engine.hpp"
#include <webview/webview.h>

// Register the JavaScript functions exposed by the application:
//
//   ctrlfSearch(query)   -> JSON string { success, query, results, total, limit, elapsed_ms }
//   ctrlfOpenUrl(url)    -> JSON string { success }   (opens an http(s) link in the system browser)
void registerBindings(webview::webview& w, engine& eng);
