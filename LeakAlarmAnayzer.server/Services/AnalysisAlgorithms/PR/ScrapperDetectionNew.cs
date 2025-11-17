using Domain.AnalysisEntities.PR;
using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class ScrapperDetectionNew
    {
        private readonly CommonOperations _commonOperations;
        private readonly MilePosts _milePosts;
        public ScrapperDetectionNew(CommonOperations commonOperations, MilePosts milePosts)
        {
            _commonOperations = commonOperations;
            _milePosts = milePosts;

        }


        public List<ScraperDetectionResult> ScraperDetection(List<(DateTime Time, int Quality)> qualityData, List<(DateTime Time, double Value)> valueData, string instrumentName, bool isReceiver, MultiDiGraph graph, DataTable legs, DataTable sensors, int type, DateTime secondCycleStartTime)
        {
            List<ScraperDetectionResult> res = new List<ScraperDetectionResult>();

            try
            {





                List<List<(string name, string type)>> allpaths;
                if (!isReceiver)
                {
                    allpaths = _commonOperations.GetAllPathsToLeg(graph, instrumentName, sensors, "sensors");
                }
                else
                {
                    allpaths = _commonOperations.GetAllPathsToLegReverse(graph, instrumentName, sensors, "sensors");
                }

                (double milePost, string legName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, isReceiver);


                int c = 0;
                int prevValue = -1;
                foreach (var valueEntry in valueData)
                {


                    // Find corresponding quality entry for the same timestamp
                    var qualityEntry = qualityData
                        .FirstOrDefault(q => q.Time == valueEntry.Time);
                    int curValue = Convert.ToInt32(valueEntry.Value);
                    if (c == 0 || valueEntry.Time < secondCycleStartTime)
                    {
                        prevValue = curValue;
                        c++;
                        continue;
                    }
                    ////c++;
                    // Check value change
                    if (curValue == 0 && prevValue == 1 && qualityEntry.Quality == 0)
                    {
                        ScraperDetectionResult scrap = new ScraperDetectionResult()
                        {
                            InstrumentName = instrumentName,
                            IsGoodQuality = true,
                            StartTime = valueEntry.Time,
                            EndTime = valueEntry.Time,
                            LegName = legName,
                            MilePost = milePost,

                        };

                        if (type == 23)
                        {
                            scrap.IsScraperDetected = true;
                        }
                        else if (type == 24 && isReceiver)
                        {
                            scrap.IsScraperRecieved = true;
                        }
                        else
                        {
                            scrap.IsScraperLaunched = true;
                        }
                        res.Add(scrap);


                    }


                }

                c = 0;
                int prevQuality = -1; prevValue = -1;
                foreach (var q in qualityData)
                {
                    if (c == 0 || q.Time < secondCycleStartTime)
                    {
                        prevValue = Convert.ToInt32(valueData[0].Value);
                        prevQuality = q.Quality;
                        c++;
                        continue;
                    }
                    //// c++;
                    var valueAtTime = valueData.FirstOrDefault(v => v.Time == q.Time);
                    bool badToGood = prevQuality == 2 && q.Quality == 0;
                    prevQuality = q.Quality;
                    int currValue = Convert.ToInt32(valueAtTime.Value);
                    if (!badToGood && q.Quality == 0)
                    {
                        prevValue = currValue;
                    }
                    if (badToGood && prevValue == 1 && currValue == 0)
                    {

                        ScraperDetectionResult scrap = new ScraperDetectionResult()
                        {
                            InstrumentName = instrumentName,
                            IsGoodQuality = false,
                            StartTime = q.Time,
                            EndTime = q.Time,
                            LegName = legName,
                            MilePost = milePost,

                        };


                        if (type == 23)
                        {
                            scrap.IsScraperDetected = true;
                        }
                        else if (type == 24 && isReceiver)
                        {
                            scrap.IsScraperRecieved = true;
                        }
                        else
                        {
                            scrap.IsScraperLaunched = true;
                        }
                        res.Add(scrap);
                    }

                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }



            return res;
        }

        public List<ScraperDetectionResult> GetScraperEvents(List<(DateTime Time, int Quality)> qualityData, List<(DateTime Time, double Value)> valueData, string instrumentName, MultiDiGraph graph, DataTable legs, DataTable sensors, DateTime secondCycleStartTime)
        {
            try
            {
                string type = sensors.AsEnumerable()
                                  .Where(row => row.Field<string>("NAME") == instrumentName)
                                  .Select(row => row.Field<string>("TYPE"))
                                  .FirstOrDefault()!;
                if (type == "24")
                {
                    string node = sensors.AsEnumerable()
                                   .Where(row => (row.Field<string>("NAME") == instrumentName && row.Field<string>("TYPE") == "24"))
                                   .Select(row => row.Field<string>("NODE"))
                                   .FirstOrDefault()!;
                    bool hasDownLeg = graph.DownStreamLEG(node);
                    if (hasDownLeg) return ScraperDetection(qualityData, valueData, instrumentName, false, graph, legs, sensors, 24, secondCycleStartTime);
                    else return ScraperDetection(qualityData, valueData, instrumentName, true, graph, legs, sensors, 24, secondCycleStartTime);

                }
                else
                {
                    return ScraperDetection(qualityData, valueData, instrumentName, false, graph, legs, sensors, 23, secondCycleStartTime);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return new List<ScraperDetectionResult>();

        }
    }
}
