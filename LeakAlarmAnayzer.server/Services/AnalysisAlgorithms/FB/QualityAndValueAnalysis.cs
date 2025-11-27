using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Diagnostics.Metrics;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class QualityAndValueAnalysis
    {
        private readonly IConfiguration _configuration;
        private readonly RateOfChanges _roc;
       /// private readonly int minFlowDeadBand = 0, minPressureDeadBand = 0, minTempDeadBand = 0, minDeadBandMinutes = 0, minFrozenMinutes = 0;

        public QualityAndValueAnalysis(IConfiguration configuration, RateOfChanges roc)
        {
            _configuration = configuration;
            ////minFlowDeadBand = Convert.ToInt32(_configuration["minFlowDeadBand"]);
            ////minPressureDeadBand = Convert.ToInt32(_configuration["minPresDeadBand"]);
            ////minTempDeadBand = Convert.ToInt32(_configuration["mintempDeadBand"]);
            ////minDeadBandMinutes = Convert.ToInt32(_configuration["minDeaBandMinutes"]);
            ////minFrozenMinutes = Convert.ToInt32(_configuration["minFrozenMinutes"]);
            _roc = roc;
        }
        // Get cached quality data
        private static List<(DateTime Time, int Quality)> GetQualityData(string instrument, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        {
            return _qualityDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, int Quality)>();
        }
        public List<string> GetQualities(string instrumentName, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache, List<NotGoodQualityInfo> notGoodInfo, DateTime secondDateTime)
        {
            Dictionary<string, string> _modelQualities = _configuration.GetSection("ModelQualities").GetChildren().ToDictionary(x => x.Key, x => x.Value)!;

            var qualityCodes = new HashSet<string>();

            try
            {
                // Use cached quality data instead of reading file
                var qualityData = GetQualityData(instrumentName, _qualityDataCache);

                if (qualityData.Count == 0)
                    return new List<string>();

                int startIndex = -1;
                string prevalue = "";

                for(int i = 0; i < qualityData.Count; i++)
                {
                   
                    int quality = qualityData[i].Quality;
                    ////int prevQuality= qualityData[i-1].Quality;
                    string qualityString = quality.ToString();

                    string valueStr = null!;
                   ///// string prevValStr = null;
                    if (_modelQualities.ContainsKey(qualityString))
                    {
                        valueStr = _modelQualities[qualityString];
                       
                        qualityCodes.Add(valueStr);
                    }
                    if (valueStr == null) continue;
                    if (i == 0)
                    {
                        if (valueStr != "Good")
                        {
                            startIndex = -1;
                            prevalue= valueStr!;
                        }
                        continue;
                    }
                   
                    if (valueStr != "Good")
                    {
                       

                        if (startIndex == -1)
                        {
                            startIndex = i;
                            prevalue = valueStr!;
                        }
                        else if(valueStr!= prevalue && startIndex!=-1)
                        {
                            DateTime startTime = qualityData[startIndex].Time;
                            DateTime endTime = qualityData[i - 1].Time;
                            if (endTime >= secondDateTime)
                            {
                                NotGoodQualityInfo obj = new NotGoodQualityInfo()
                                {
                                    InstrumentName = instrumentName,
                                    Quality = prevalue,
                                    StartTime = startTime,
                                    EndTime = endTime,
                                };
                                notGoodInfo.Add(obj);
                            }

                            startIndex = i;
                            prevalue= valueStr!;
                        }
                    }
                    else
                    {
                        if (startIndex != -1)
                        {
                            DateTime startTime = qualityData[startIndex].Time;
                            DateTime endTime = qualityData[i - 1].Time;
                            if (endTime >= secondDateTime)
                            {
                                NotGoodQualityInfo obj = new NotGoodQualityInfo()
                                {
                                    InstrumentName = instrumentName,
                                    Quality = prevalue,
                                    StartTime = startTime,
                                    EndTime = endTime,
                                };
                                notGoodInfo.Add(obj);
                            }
                        }
                        startIndex = -1;
                        prevalue = "";
                    }
                    if (i == qualityData.Count - 1 && startIndex!=-1)
                    {
                        DateTime startTime = qualityData[startIndex].Time;
                        DateTime endTime = qualityData[i].Time;
                        if (endTime >= secondDateTime)
                        {
                            NotGoodQualityInfo obj = new NotGoodQualityInfo()
                            {
                                InstrumentName = instrumentName,
                                Quality = prevalue,
                                StartTime = startTime,
                                EndTime = endTime,
                            };
                            notGoodInfo.Add(obj);
                        }
                    }
                }
                ////// Process quality data from cache
                ////for (int i = qualityData.Count - 1; i >= 0; i--)
                ////{
                ////    int quality = qualityData[i].Quality;

                ////    // Convert quality value to string for lookup
                ////    string valueStr = quality.ToString();

                ////    if (_modelQualities.ContainsKey(valueStr))
                ////    {
                ////        qualityCodes.Add(_modelQualities[valueStr]);
                ////    }
                ////    if (valueStr != "Good"&&  startIndex==-1)
                ////    {
                ////        startIndex = i;
                ////    }
                ////    else if(valueStr=="Good" && startIndex != -1)
                ////    {
                ////        DateTime startTime = qualityData[startIndex].Time;
                ////        DateTime endTime = qualityData[i - 1].Time;
                ////        if(endTime>= secondDateTime)
                ////        {
                ////            NotGoodQualityInfo obj = new NotGoodQualityInfo()
                ////            {
                ////                InstrumentName = instrumentName,
                ////                Quality = "Not Good",
                ////                StartTime = startTime,
                ////                EndTime = endTime,
                ////            };
                ////            notGoodInfo.Add(obj);
                ////        }
                        
                ////        startIndex = -1;
                ////    }
                ////}
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            ////instrumentsQualities[instrument] = qualityCodes.ToList();

            return qualityCodes.ToList();
        }
        private static List<(DateTime Time, double Value)> GetValueData(string instrument, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache)
        {
            return _valueDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, double Value)>();
        }

        public static List<string> GoodBadPersistences(DataRow match)
        {

            string apss = match.Field<string>("APSSN") ?? string.Empty;
            string gpss = match.Field<string>("GPSSN") ?? string.Empty;

            return new List<string> { apss, gpss };

        }
        private static bool IsNotGoodInstruments(List<string> qualities)
        {
            try
            {
                if (qualities.Count > 1) return true;
                else if (qualities.Count == 1 && qualities[0] == "Good") return false;
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return true;
        }

        public QualityAndValueAnalysisResult GetQualityAndValueAnalysis(List<string> flowInstruments, List<string> valves, DataTable sensors, List<InstrumentConnectionEvent> connectionEvents,
    Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache, string csvResultsPath, DateTime secondDateTime)
        {
            // Use thread-safe collections for parallel processing
            var instrumentsQualities = new System.Collections.Concurrent.ConcurrentDictionary<string, List<string>>();
            var goodBadPersistences = new System.Collections.Concurrent.ConcurrentDictionary<string, List<string>>();
            var frozenInstruments = new System.Collections.Concurrent.ConcurrentDictionary<string, DataTable>();
            var offsetInstruments = new System.Collections.Concurrent.ConcurrentDictionary<string, string>();
            var gainInstruments = new System.Collections.Concurrent.ConcurrentDictionary<string, string>();
            var deadBandInstruments = new System.Collections.Concurrent.ConcurrentDictionary<string, DataTable>();
            var rocResults = new System.Collections.Concurrent.ConcurrentBag<RocAnalysisResult>();
            var notGoodValves = new System.Collections.Concurrent.ConcurrentBag<string>();
            var notGoodFlowMeters = new System.Collections.Concurrent.ConcurrentBag<string>();
            var instrumentaverages = new System.Collections.Concurrent.ConcurrentDictionary<string, List<(DateTime Time, double Average)>>();

            QualityAndValueAnalysisResult res = new QualityAndValueAnalysisResult();
            List<NotGoodQualityInfo> notGoodInfo= new List<NotGoodQualityInfo>();
            // Process instruments in parallel
            Parallel.ForEach(flowInstruments, new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount }, instrument =>
            {
                try
                {
                    var qualities = GetQualities(instrument, _qualityDataCache, notGoodInfo, secondDateTime);
                    instrumentsQualities[instrument] = qualities;

                    var valueData = GetValueData(instrument, _valueDataCache);
                    if (valueData.Count == 0) return; // 'return' in Parallel.ForEach acts like 'continue'

                    if (IsNotGoodInstruments(qualities))
                    {
                        notGoodFlowMeters.Add(instrument);

                    }
                    ////(var instrumentRocResults, List<(DateTime Time, double Average)> averages) = _roc.ROCCheck(instrument, valueData, connectionEvents);

                    ////////// Add each result individually to the thread-safe collection
                    ////foreach (var rocResult in instrumentRocResults)
                    ////{
                    ////    rocResults.Add(rocResult);
                    ////}
                    ////instrumentaverages[instrument] = averages;
                }
                catch (Exception e)
                {
                    Console.WriteLine(e.ToString());
                }
            });

            Parallel.ForEach(valves, new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount }, instrument =>
            {
                try
                {
                    var qualities = GetQualities(instrument, _qualityDataCache, notGoodInfo, secondDateTime);
                    instrumentsQualities[instrument] = qualities;

                    var valueData = GetValueData(instrument, _valueDataCache);
                    if (valueData.Count == 0) return; // 'return' in Parallel.ForEach acts like 'continue'

                    if (IsNotGoodInstruments(qualities))
                    {
                        notGoodValves.Add(instrument);

                    }
                }
                catch (Exception e)
                {
                    Console.WriteLine(e.ToString());
                }
            });

            NotGoodQualityInfo notGoodObj= new NotGoodQualityInfo();
            notGoodObj.InstrumentName = "DummyInstrument";
            notGoodObj.Quality = "Bad";
            notGoodObj.StartTime = DateTime.Now;
            notGoodObj.EndTime= DateTime.Now;
            notGoodInfo.Add(notGoodObj);

            res.InstrumentsQualities = new Dictionary<string, List<string>>(instrumentsQualities);
            res.GoodBadPersistences = new Dictionary<string, List<string>>(goodBadPersistences);
            res.FrozenInstruments = new Dictionary<string, DataTable>(frozenInstruments);
            res.OffsetInstruments = new Dictionary<string, string>(offsetInstruments);
            res.GainInstruments = new Dictionary<string, string>(gainInstruments);
            res.DeadBandInstruments = new Dictionary<string, DataTable>(deadBandInstruments);
            res.RocResults = rocResults.ToList();
            res.NotGoodValves = notGoodValves.ToList();
            res.NotGoodFlowMeters = notGoodFlowMeters.ToList();
            res.Instrumentaverages = new Dictionary<string, List<(DateTime Time, double Average)>>(instrumentaverages);
            res.NotGoodQualityInfos = notGoodInfo;
            if (res.RocResults.Count > 0) _roc.SaveRocResultsToCsv(res.RocResults, "ROC Result", csvResultsPath);

            return res;

        }




        ////public QualityAndValueAnalysisResult GetQualityAndValueAnalysis(List<string> flowInstruments, List<string> valves, List<string> csvFiles, DataTable sensors, List<InstrumentConnectionEvent> connectionEvents,
        ////    Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        ////{
        ////    Dictionary<string, List<string>> instrumentsQualities = new Dictionary<string, List<string>>();
        ////    Dictionary<string, List<string>> goodBadPersistences = new Dictionary<string, List<string>>();
        ////    Dictionary<string, DataTable> frozenInstruments = new Dictionary<string, DataTable>();
        ////    Dictionary<string, string> offsetInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, string> gainInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, DataTable> deadBandInstruments = new Dictionary<string, DataTable>();
        ////    List<RocAnalysisResult> rocResults = new List<RocAnalysisResult>();
        ////    List<string> notGoodValves = new List<string>();
        ////    List<string> notGoodFlowMeters = new List<string>();
        ////    Dictionary<string, List<(DateTime Time, double Average)>> instrumentaverages = new Dictionary<string, List<(DateTime Time, double Average)>>();
        ////    QualityAndValueAnalysisResult res = new QualityAndValueAnalysisResult();
        ////    foreach (string instrument in flowInstruments)
        ////    {
        ////        try
        ////        {

        ////            instrumentsQualities[instrument] = GetQualities(instrument, _qualityDataCache);

        ////            var valueData = GetValueData(instrument, _valueDataCache);
        ////            if (valueData.Count == 0) continue;
        ////            if (IsNotGoodInstruments(instrumentsQualities[instrument]))
        ////            {
        ////                notGoodFlowMeters.Add(instrument);

        ////            }
        ////            (var instrumentRocResults, List<(DateTime Time, double Average)> averages) = _roc.ROCCheck(instrument, valueData, connectionEvents);

        ////            // Add each result individually to the thread-safe collection
        ////            foreach (var rocResult in instrumentRocResults)
        ////            {
        ////                rocResults.Add(rocResult);
        ////            }
        ////            instrumentaverages[instrument] = averages;

        ////        }
        ////        catch (Exception e)
        ////        {
        ////            Console.WriteLine(e.ToString());
        ////        }

        ////    }

        ////    foreach (string instrument in valves)
        ////    {
        ////        try
        ////        {

        ////            instrumentsQualities[instrument] = GetQualities(instrument, _qualityDataCache);

        ////            var valueData = GetValueData(instrument, _valueDataCache);
        ////            if (valueData.Count == 0) continue;

        ////            if (IsNotGoodInstruments(instrumentsQualities[instrument]))
        ////            {
        ////                notGoodValves.Add(instrument);

        ////            }
        ////        }
        ////        catch (Exception e)
        ////        {
        ////            Console.WriteLine(e.ToString());
        ////        }

        ////    }
        ////    res.InstrumentsQualities = instrumentsQualities;
        ////    res.GoodBadPersistences = goodBadPersistences;
        ////    res.FrozenInstruments = frozenInstruments;
        ////    res.OffsetInstruments = offsetInstruments;
        ////    res.GainInstruments = gainInstruments;
        ////    res.DeadBandInstruments = deadBandInstruments;
        ////    res.RocResults = rocResults;
        ////    res.NotGoodValves = notGoodValves;
        ////    res.NotGoodFlowMeters = notGoodFlowMeters;
        ////    res.Instrumentaverages = instrumentaverages;
        ////    return res;

        ////}


        ////public QualityAndValueAnalysisResult GetQualityAndValueAnalysis(List<string> instruments, List<string> csvFiles, DataTable sensors, List<InstrumentConnectionEvent> connectionEvents,
        ////    Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        ////{
        ////    Dictionary<string, List<string>> instrumentsQualities = new Dictionary<string, List<string>>();
        ////    Dictionary<string, List<string>> goodBadPersistences = new Dictionary<string, List<string>>();
        ////    Dictionary<string, DataTable> frozenInstruments = new Dictionary<string, DataTable>();
        ////    Dictionary<string, string> offsetInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, string> gainInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, DataTable> deadBandInstruments = new Dictionary<string, DataTable>();
        ////    List<RocAnalysisResult> rocResults = new List<RocAnalysisResult>();
        ////    List<string> notGoodValves = new List<string>();
        ////    List<string> notGoodFlowMeters = new List<string>();
        ////    Dictionary<string, List<(DateTime Time, double Average)>> instrumentaverages = new Dictionary<string, List<(DateTime Time, double Average)>>();
        ////    QualityAndValueAnalysisResult res = new QualityAndValueAnalysisResult();
        ////    foreach (string instrument in instruments)
        ////    {
        ////        try
        ////        {

        ////            instrumentsQualities[instrument] = GetQualities(instrument, _qualityDataCache);

        ////            var valueData = GetValueData(instrument, _valueDataCache);
        ////            if (valueData.Count == 0) continue;

        ////            ////Getting good bad persistences
        ////            var match = sensors.AsEnumerable().FirstOrDefault(row => row.Field<string>("NAME") == instrument);
        ////            if (match != null)
        ////            {


        ////                string type = match.Field<string>("TYPE")!;
        ////                if ((type == "3" || type == "20") && IsNotGoodInstruments(instrumentsQualities[instrument]))
        ////                {
        ////                    if (type == "3") notGoodFlowMeters.Add(instrument);
        ////                    else if (type == "20") notGoodValves.Add(instrument);
        ////                }
        ////                if (type == "3" || type == "7")
        ////                {
        ////                    (var instrumentRocResults, List<(DateTime Time, double Average)> averages) = _roc.ROCCheck(instrument, valueData, connectionEvents);
        ////                    rocResults.AddRange(instrumentRocResults);
        ////                    instrumentaverages[instrument] = averages;
        ////                }


        ////            }
        ////        }
        ////        catch (Exception e)
        ////        {
        ////            Console.WriteLine(e.ToString());
        ////        }

        ////    }
        ////    res.InstrumentsQualities = instrumentsQualities;
        ////    res.GoodBadPersistences = goodBadPersistences;
        ////    res.FrozenInstruments = frozenInstruments;
        ////    res.OffsetInstruments = offsetInstruments;
        ////    res.GainInstruments = gainInstruments;
        ////    res.DeadBandInstruments = deadBandInstruments;
        ////    res.RocResults = rocResults;
        ////    res.NotGoodValves = notGoodValves;
        ////    res.NotGoodFlowMeters = notGoodFlowMeters;
        ////    res.Instrumentaverages = instrumentaverages;
        ////    return res;

        ////}



        ////public QualityAndValueAnalysisResult GetQualityAndValueAnalysis( List<string> instruments, List<string> csvFiles, DataTable sensors,  List<InstrumentConnectionEvent> connectionEvents,
        ////    Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        ////{
        ////    Dictionary<string, List<string>> instrumentsQualities = new Dictionary<string, List<string>>();
        ////    Dictionary<string, List<string>> goodBadPersistences = new Dictionary<string, List<string>>();
        ////    Dictionary<string, DataTable> frozenInstruments = new Dictionary<string, DataTable>();
        ////    Dictionary<string, string> offsetInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, string> gainInstruments = new Dictionary<string, string>();
        ////    Dictionary<string, DataTable> deadBandInstruments = new Dictionary<string, DataTable>();
        ////    List<RocAnalysisResult> rocResults = new List<RocAnalysisResult>();
        ////    List<string> notGoodValves = new List<string>();
        ////    List<string> notGoodFlowMeters = new List<string>();
        ////    Dictionary<string, List<(DateTime Time, double Average)>> instrumentaverages = new Dictionary<string, List<(DateTime Time, double Average)>>();
        ////    QualityAndValueAnalysisResult res= new QualityAndValueAnalysisResult();
        ////    foreach (string instrument in instruments)
        ////    {
        ////        try
        ////        {

        ////            instrumentsQualities[instrument] = GetQualities(instrument, _qualityDataCache);

        ////            var valueData = GetValueData(instrument, _valueDataCache);
        ////            if (valueData.Count == 0) continue;


        ////            string fileEndWithQuality = instrument + "^Quality.csv";



        ////            string previousValue = string.Empty;
        ////            DateTime? freezeStartTime = null;


        ////            ///Getting good bad persistences
        ////            var match = sensors.AsEnumerable().FirstOrDefault(row => row.Field<string>("NAME") == instrument);
        ////            if (match != null)
        ////            {
        ////                goodBadPersistences[instrument] = GoodBadPersistences(match);

        ////                string type = match.Field<string>("TYPE")!;
        ////                if ((type == "3" || type == "20") && IsNotGoodInstruments(instrumentsQualities[instrument]))
        ////                {
        ////                    if (type == "3") notGoodFlowMeters.Add(instrument);
        ////                    else if (type == "20") notGoodValves.Add(instrument);
        ////                }
        ////                if (type == "3" || type == "7")
        ////                {
        ////                    (var instrumentRocResults, List<(DateTime Time, double Average)> averages) = _roc.ROCCheck(instrument, valueData, connectionEvents);
        ////                    rocResults.AddRange(instrumentRocResults);
        ////                    instrumentaverages[instrument] = averages;
        ////                }

        ////                // Check if GAIN column exists and has value
        ////                if (sensors.Columns.Contains("CALCMP") && !string.IsNullOrWhiteSpace(match.Field<string>("CALCMP")) && match.Field<string>("CALCMP") == "7")
        ////                {
        ////                    gainInstruments[instrument] = match.Field<string>("RVALMP")!;
        ////                }
        ////                else if (sensors.Columns.Contains("OFFSN") && !string.IsNullOrWhiteSpace(match.Field<string>("OFFSN")))
        ////                {
        ////                    offsetInstruments[instrument] = match.Field<string>("OFFSN")!;
        ////                }

        ////                if (type == "3" || type == "7" || type == "1" || type == "2")
        ////                {
        ////                    DataTable frozenDataTable = new DataTable(), deadBandTable = new DataTable();

        ////                    frozenDataTable.Columns.Add("StartTime", typeof(DateTime));
        ////                    frozenDataTable.Columns.Add("EndTime", typeof(DateTime));
        ////                    frozenDataTable.Columns.Add("Duration(MINs)", typeof(double));

        ////                    deadBandTable.Columns.Add("StartTime", typeof(DateTime));
        ////                    deadBandTable.Columns.Add("EndTime", typeof(DateTime));
        ////                    deadBandTable.Columns.Add("Duration(MINs)", typeof(double));
        ////                    deadBandTable.Columns.Add("ChangeInValue", typeof(double));

        ////                    for (int i = 0; i < valueData.Count; i++)
        ////                    {
        ////                        var (currentTime, value) = valueData[i];

        ////                        if (previousValue == string.Empty)
        ////                        {
        ////                            previousValue = value.ToString();
        ////                            freezeStartTime = currentTime;

        ////                            continue;
        ////                        }

        ////                        if (value.ToString() != previousValue)
        ////                        {
        ////                            try
        ////                            {
        ////                                DateTime freezeEndTime = valueData[i - 1].Time;
        ////                                var duration = (freezeEndTime - freezeStartTime)?.TotalMinutes;
        ////                                double changeInValue = value - double.Parse(previousValue);
        ////                                if (duration >= minDeadBandMinutes && duration < minFrozenMinutes)
        ////                                {
        ////                                    bool isFlowValid = (type == "3" || type == "7") && changeInValue >= minFlowDeadBand;
        ////                                    bool isPressureValid = (type == "1" && changeInValue >= minPressureDeadBand);
        ////                                    bool isTempValid = (type == "2" && changeInValue >= minTempDeadBand);
        ////                                    if (isFlowValid || isPressureValid || isTempValid)
        ////                                    {
        ////                                        deadBandTable.Rows.Add(freezeStartTime, freezeEndTime, duration, changeInValue);
        ////                                    }
        ////                                }
        ////                                else if (duration >= minFrozenMinutes)
        ////                                {
        ////                                    frozenDataTable.Rows.Add(freezeStartTime, freezeEndTime, duration);

        ////                                }

        ////                                // Reset for next series
        ////                                previousValue = value.ToString();
        ////                                freezeStartTime = currentTime;
        ////                            }
        ////                            catch (Exception ex)
        ////                            {
        ////                                Console.WriteLine(ex.Message);
        ////                            }


        ////                        }

        ////                    }
        ////                    if (frozenDataTable.Rows.Count > 0)
        ////                    {
        ////                        frozenInstruments[instrument] = frozenDataTable;
        ////                        ////SaveDataTableToCsv(frozenDataTable, instrument, "Frozen Results");
        ////                    }
        ////                    if (deadBandTable.Rows.Count > 0)
        ////                    {
        ////                        deadBandInstruments[instrument] = deadBandTable;
        ////                        ////SaveDataTableToCsv(deadBandTable, instrument, "DeadBand Results");

        ////                    }

        ////                }


        ////            }
        ////        }
        ////        catch (Exception e)
        ////        {
        ////            Console.WriteLine(e.ToString());
        ////        }

        ////    }
        ////    res.InstrumentsQualities = instrumentsQualities;
        ////    res.GoodBadPersistences= goodBadPersistences;
        ////    res.FrozenInstruments= frozenInstruments;
        ////    res.OffsetInstruments = offsetInstruments;
        ////    res.GainInstruments = gainInstruments;
        ////    res.DeadBandInstruments = deadBandInstruments;
        ////    res.RocResults = rocResults;
        ////    res.NotGoodValves= notGoodValves;
        ////    res.NotGoodFlowMeters= notGoodFlowMeters;
        ////    res.Instrumentaverages = instrumentaverages;
        ////    return res;

        ////}


    }
}
