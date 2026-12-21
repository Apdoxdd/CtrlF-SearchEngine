#include "engine.hpp"
#include "webview_app.hpp"

#include <cstdlib>
#include <cstring>
#include <exception>
#include <iostream>
#include <string>
#include <algorithm>
#include <initializer_list>

#ifndef _WIN32
#include <sys/resource.h>
#endif

// The crawler opens many sockets at once and SQLite needs spare descriptors too.
// Raise the process file descriptor limit when possible.
static void raiseFileDescriptorLimit()
{
#ifndef _WIN32
    rlimit limit{};

    if (getrlimit(RLIMIT_NOFILE, &limit) != 0)
        return;

    // Biggest first: macOS refuses anything above 10240.
    for (const rlim_t wanted : {
        rlim_t(65536),
        rlim_t(10240),
        rlim_t(4096)
    })
    {
        const rlim_t target = std::min(wanted, limit.rlim_max);

        if (target <= limit.rlim_cur)
            return;

        rlimit next = limit;
        next.rlim_cur = target;

        if (setrlimit(RLIMIT_NOFILE, &next) == 0)
            return;
    }
#endif
}


// The old terminal interface, kept for debugging:
// ./ctrlf --cli
// (add --crawl to also start the crawler)
static void runCli(engine& eng)
{
    std::cout << "\nIndexer and PageRanker are running in the background.\n"
              << "Type a query and press ENTER.\n"
              << "Commands:  :refresh  reload the index now,  exit  quit\n\n";

    std::string line;

    while (true)
    {
        std::cout << "Enter your query: " << std::flush;

        if (!std::getline(std::cin, line))
            break;

        if (line == "exit" || line == "quit")
            break;

        if (line.empty())
            continue;

        if (line == ":refresh")
        {
            if (eng.refreshCache())
                std::cout << "Loaded " << eng.cachedDocumentCount()
                          << " documents.\n";
            else
                std::cout << "Refresh failed.\n";

            continue;
        }

        if (eng.cachedDocumentCount() == 0)
        {
            std::cout << "Nothing is indexed yet, try again in a moment.\n";
            continue;
        }

        const auto results = eng.search(line, 20);

        if (results.empty())
        {
            std::cout << "No results.\n";
            continue;
        }

        for (std::size_t i = 0; i < results.size(); ++i)
            std::cout << "Rank " << i + 1 << ": " << results[i].url
                      << "  (score " << results[i].score << ")\n";
    }
}


int main(int argc, char** argv)
{
    // Raise descriptor limit before initializing the engine.
    raiseFileDescriptorLimit();

    bool cliMode = false;
    bool crawlAtStart = false;

    // Parse command-line arguments.
    for (int i = 1; i < argc; ++i)
    {
        if (std::strcmp(argv[i], "--cli") == 0)
            cliMode = true;
        else if (std::strcmp(argv[i], "--crawl") == 0)
            crawlAtStart = true;
    }

    try
    {
        {
            engine eng;

            std::cout << "Database: " << eng.databasePath() << '\n'
                      << "Schema:   " << eng.schemaPath() << '\n';

            eng.startBackgroundWorkers();

            // Discovery is off unless requested.
            if (crawlAtStart)
            {
                eng.startCrawler();
                std::cout << "Discovery started (--crawl).\n";
            }
            else
            {
                std::cout << "Discovery is off (start it from the window, "
                          << "or run with --crawl).\n";
            }

            if (cliMode)
            {
                runCli(eng);
            }
            else
            {
                std::cout << "Opening the window "
                          << "(use --cli for the terminal interface).\n";

                // Must run on the main thread.
                // Blocks until the window closes.
                runWebView(eng);
            }

            if (eng.crawlerState() != crawler_state::stopped)
                std::cout << "\nStopping crawler "
                          << "(waiting for in-flight downloads)...\n"
                          << std::flush;

            // Engine destructor handles shutdown.
        }

        std::cout << "Shutting down.\n" << std::flush;
    }
    catch (const std::exception& e)
    {
        std::cerr << "Fatal: " << e.what() << '\n';
        return 1;
    }

    // Indexer and PageRanker threads are detached and have no stop flag.
    std::_Exit(0);
}
