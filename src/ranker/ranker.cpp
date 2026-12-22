#include "ranker.hpp"
#include <cmath>

#include <algorithm>
#include <climits>
#include <cstdlib>

#include <algorithm>
#include <vector>
#include <set>
#include <map>

Ranker::Ranker(
    const std::vector<PostingList>& matchedLists,
    const std::vector<DocumentMeta>& documentMeta)
    : matchedLists_(matchedLists),
      documentMeta_(documentMeta)
{
    const double totalDocs = static_cast<double>(documentMeta_.size());
    queryTermWeights_.reserve(matchedLists_.size());

    for(int i=0; i<matchedLists_.size(); i++)
    {
        long int df = matchedLists_[i].postings.size();
        if (df == 0 || totalDocs == 0.0)
        {
            queryTermWeights_.push_back(0.0);
            continue;
        }
        double w_tq = std::log10(totalDocs / static_cast<double>(df));
        queryTermWeights_.push_back(w_tq);
        queryNorm_ += w_tq * w_tq;
    }
    queryNorm_ = std::sqrt(queryNorm_);
}


double Ranker::cosineScore(unsigned int doc_id) const
{
    if (doc_id >= documentMeta_.size() || queryNorm_ == 0.0 ||
        documentMeta_[doc_id].l2_norm == 0.0)
    {
        return 0.0;
    }
    const double normSmoothing = 20.0;
    double denominator = queryNorm_ * (documentMeta_[doc_id].l2_norm + normSmoothing);
    double numerator = 0.0;

    for(int i = 0; i<matchedLists_.size(); i++)
    {
        for(int j=0; j<matchedLists_[i].postings.size();j++)
            if(doc_id == matchedLists_[i].postings[j].doc_id)
                numerator += matchedLists_[i].postings[j].weight * queryTermWeights_[i];
                
    }
    return numerator / denominator;
}

double Ranker::pageRankScore(unsigned int doc_id) const
{
    return documentMeta_[doc_id].page_rank;
}

double Ranker::proximityScore(unsigned int doc_id) const
{
    // 1. Collect the position list of every query term found in this doc
    std::vector<const decltype(Posting::positions)*> found;
    for(int i=0; i<matchedLists_.size(); i++)
    {
        for(int j=0; j<matchedLists_[i].postings.size(); j++)
        {
            if(doc_id == matchedLists_[i].postings[j].doc_id)
            {
                found.push_back(&matchedLists_[i].postings[j].positions);
                break;
            }
        }
    }

    // 2. Compare every pair of terms using two pointers
    int minDist = INT_MAX;
    for(int a=0; a<found.size(); a++)
    {
        for(int b=a+1; b<found.size(); b++)
        {
            const auto& first = *found[a];
            const auto& second = *found[b];
            size_t i = 0;
            size_t j = 0;
            while(i < first.size() && j < second.size())
            {
                int dist = std::abs(static_cast<int>(first[i]) - static_cast<int>(second[j]));
                if(dist > 0 && dist < minDist)
                    minDist = dist;

                // Move the pointer at the smaller position
                if(first[i] < second[j])
                    ++i;
                else
                    ++j;
            }
        }
    }

    // Fewer than two terms in the doc means no proximity score
    if(minDist == INT_MAX)
        return 0.0;
    return 1.0 / minDist;
}

unsigned int Ranker::getRank(const std::map<unsigned int, double>& scores, unsigned int doc_id) const
{
    const double targetScore = scores.at(doc_id);
    unsigned int rank = 1;

    for (std::map<unsigned int, double>::const_iterator it = scores.begin(); it != scores.end(); ++it)
    {
        if (it->second > targetScore)
        {
            ++rank;
        }
    }
    return rank;
}

std::vector<ScoredDoc> Ranker::rankTopK(int k) const
{
    std::map<unsigned int, unsigned int> doc_ids;   //Key is doc_id and value is number of occurances
    for(int i=0; i<matchedLists_.size(); i++)
    {
        for(int j = 0; j<matchedLists_[i].postings.size(); j++)
        {
            ++doc_ids[matchedLists_[i].postings[j].doc_id];
        }
    }

    std::map<unsigned int, double>  cosineRanking;
    std::map<unsigned int, double>  pageRankRanking;
    std::map<unsigned int, double>  proximityRanking;

    for(std::map<unsigned int, unsigned int>::const_iterator it = doc_ids.begin(); it != doc_ids.end(); ++it)
    {
        cosineRanking.emplace(it->first, cosineScore(it->first));
        pageRankRanking.emplace(it->first, pageRankScore(it->first));
        proximityRanking.emplace(it->first, proximityScore(it->first));
    }

    std::map<unsigned int, double> finalRanking;
    for (std::map<unsigned int, unsigned int>::const_iterator it = doc_ids.begin(); it != doc_ids.end(); ++it)
    {
        double finalScore = 0.0;

        if (cosineRanking[it->first] > 0.0)
            finalScore += 1.0 / (RRF_K + getRank(cosineRanking, it->first));

        if (pageRankRanking[it->first] > 0.0)
            finalScore += 0.05 / (RRF_K + getRank(pageRankRanking, it->first));

        if (proximityRanking[it->first] > 0.0)
            finalScore += 1.0 / (RRF_K + getRank(proximityRanking, it->first));

        finalRanking.emplace(it->first, finalScore);
    }
    int maxOccurance = 1;
    for(std::map<unsigned int, unsigned int>::const_iterator it = doc_ids.begin(); it != doc_ids.end(); ++it)
    {
        if(it->second > maxOccurance)
            maxOccurance = it -> second;  
    }
    std::vector<ScoredDoc> results;
    while (results.size() < static_cast<size_t>(k) && maxOccurance > 0)
    {
        std::vector<ScoredDoc> bucket;
        for (std::map<unsigned int, unsigned int>::const_iterator it2 = doc_ids.begin(); it2 != doc_ids.end(); ++it2)
        {
            if (it2->second == maxOccurance)
                bucket.push_back({it2->first, finalRanking[it2->first]});
        }

        std::sort(bucket.begin(), bucket.end()); // keeps best scores in this tier first

        for (size_t i = 0; i < bucket.size() && results.size() < static_cast<size_t>(k); ++i)
            results.push_back(bucket[i]);

        maxOccurance--;
    }

    return results;
}
