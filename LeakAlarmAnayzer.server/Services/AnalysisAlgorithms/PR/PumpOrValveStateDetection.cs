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
    public class PumpOrValveStateDetection
    {
        private readonly CommonOperations _commonOperations;
        private readonly MilePosts _milePosts;
        public PumpOrValveStateDetection(CommonOperations commonOperations, MilePosts milePosts)
        {
            _commonOperations = commonOperations;
            _milePosts = milePosts;
        }

        public List<PumpOrValveStateDetectionResult> StateDetection(List<(DateTime Time, int Quality)> qualityData, List<(DateTime Time, double Value)> valueData, string instrumentName, MultiDiGraph graph, DataTable legs, DataTable devices, bool isPump, DateTime secondCycleDate)
        {
            List<PumpOrValveStateDetectionResult> results = new List<PumpOrValveStateDetectionResult>();

            try
            {



                List<List<(string name, string type)>> allpaths;

                allpaths = _commonOperations.GetAllPathsToLeg(graph, instrumentName, devices, "device");
                (double milePost, string legName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, false);

                int c = 0;
                double prevValue = -1;
                foreach (var valueEntry in valueData)
                {

                    if (c == 0 || valueEntry.Time < secondCycleDate)
                    {
                        c++;
                        prevValue = valueEntry.Value;
                        continue;
                    }

                    ////c++;
                    // Find corresponding quality entry for the same timestamp
                    var qualityEntry = qualityData
                        .FirstOrDefault(q => q.Time == valueEntry.Time);
                    int curValue = Convert.ToInt32(valueEntry.Value);

                    // Check value change
                    if (curValue != (int)prevValue && qualityEntry.Quality == 0)
                    {
                        PumpOrValveStateDetectionResult obj = new PumpOrValveStateDetectionResult()
                        {
                            InstrumentName = instrumentName,
                            IsGoodQuality = true,
                            DetectedTime = valueEntry.Time,
                            LegName = legName,
                            MilePost = milePost,

                        };
                        if (isPump) obj.IsPumpStateDetected = true;
                        else obj.IsValveStateDetected = true;
                        results.Add(obj);
                    }
                    prevValue = curValue;
                }

                c = 0;
                int prevQuality = -1; prevValue = -1;
                foreach (var q in qualityData)
                {
                    if (c == 0 || q.Time < secondCycleDate)
                    {
                        prevValue = Convert.ToInt32(valueData[0].Value);
                        prevQuality = q.Quality;
                        c++;
                        continue;
                    }
                    ////c++;
                    var valueAtTime = valueData
                        .Where(v => v.Time <= q.Time)
                        .OrderByDescending(v => v.Time)
                        .FirstOrDefault();
                    bool badToGood = prevQuality == 2 && q.Quality == 0;
                    prevQuality = q.Quality;
                    bool valueChanged = Convert.ToInt32(valueAtTime.Value) != (int)prevValue;



                    if (badToGood && valueChanged)
                    {
                        PumpOrValveStateDetectionResult obj = new PumpOrValveStateDetectionResult()
                        {
                            InstrumentName = instrumentName,
                            IsGoodQuality = false,
                            DetectedTime = valueAtTime.Time,
                            LegName = legName,
                            MilePost = milePost,

                        };
                        if (isPump) obj.IsPumpStateDetected = true;
                        else obj.IsValveStateDetected = true;
                        results.Add(obj);
                    }
                    if (q.Quality == 0)
                    {
                        prevValue = valueAtTime.Value;
                    }

                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }

            return results;
        }
    }
}
