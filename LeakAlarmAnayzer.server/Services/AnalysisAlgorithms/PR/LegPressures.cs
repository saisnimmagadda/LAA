using Data.Repositories;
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
    public class LegPressures
    {
        private readonly CommonOperations _commonOperations;
        private readonly InputDataRepository _inputDataRepository;
        private readonly MilePosts _milePosts;

        public LegPressures(CommonOperations commonOperations, InputDataRepository inputDataRepository, MilePosts milePosts) 
        {
            _commonOperations= commonOperations;
            _inputDataRepository= inputDataRepository;
            _milePosts= milePosts;
        }


        public void GetLegPressures(List<PumpOrValveStateDetectionResult> deviceStateEvents, string csvFile, MultiDiGraph graph, DataTable legs, DataTable devices)
        {
            var data = _inputDataRepository.ReadParamSeries(csvFile, new List<string>(), true, false);
            
            DataTable presRes= new DataTable();
            presRes.Columns.Add("ValveName", typeof(string));
            presRes.Columns.Add("EventTime", typeof(DateTime));
            presRes.Columns.Add("UpLegUpPressBefore", typeof(double));
            presRes.Columns.Add("UpLegUpPressAfter", typeof(double));
            presRes.Columns.Add("UpLegDnPressBefore", typeof(double));
            presRes.Columns.Add("UpLegDnPressAfter", typeof(double));
            presRes.Columns.Add("DnLegUpPressBefore", typeof(double));
            presRes.Columns.Add("DnLegUpPressAfter", typeof(double));
            presRes.Columns.Add("DnLegDnPressBefore", typeof(double));
            presRes.Columns.Add("DnLegDnPressAfter", typeof(double));



            foreach (var deviceStateEvent in deviceStateEvents)
            {
                DataRow row = presRes.NewRow();
                
                
                if (deviceStateEvent.IsValveStateDetected)
                {
                    string valveName = deviceStateEvent.InstrumentName;
                    string downLegName = deviceStateEvent.LegName;
                    DateTime eventDetectedTime= deviceStateEvent.DetectedTime;
                    row["ValveName"] = valveName;
                    row["EventTime"] = eventDetectedTime;


                    if (downLegName != null)
                    {
                        string downStreamParamName = downLegName + ":DownstreamPressure";
                        string upStreamParamName = downLegName + ":UpstreamPressure";
                        var downStreamPressureData = data[downStreamParamName];
                        var upStreamPressureData = data[upStreamParamName];
                    }

                    List<List<(string name, string type)>> allpaths;

                    allpaths = _commonOperations.GetAllPathsToLegReverse(graph, valveName, devices, "device");
                    (double _, string upLegName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, true);
                    if(upLegName != null)
                    {
                        string downStreamParamName = upLegName + ":DownstreamPressure";
                        string upStreamParamName = upLegName + ":UpstreamPressure";
                        var downStreamPressureData = data[downStreamParamName];
                        var upStreamPressureData = data[upStreamParamName];
                    }

                }
            }
        }

        public void GetCalculatedPressureTransients(List<PumpOrValveStateDetectionResult> deviceStateEvents, string csvFile, MultiDiGraph graph, DataTable legs, DataTable devices)
        {
            var data = _inputDataRepository.ReadParamSeries(csvFile, new List<string>(), true, false);

            DataTable presRes = new DataTable();
            presRes.Columns.Add("ValveName", typeof(string));
            presRes.Columns.Add("EventTime", typeof(DateTime));
            presRes.Columns.Add("UpLegUpPressBefore", typeof(double));
            presRes.Columns.Add("UpLegUpPressAfter", typeof(double));
            presRes.Columns.Add("UpLegDnPressBefore", typeof(double));
            presRes.Columns.Add("UpLegDnPressAfter", typeof(double));
            presRes.Columns.Add("DnLegUpPressBefore", typeof(double));
            presRes.Columns.Add("DnLegUpPressAfter", typeof(double));
            presRes.Columns.Add("DnLegDnPressBefore", typeof(double));
            presRes.Columns.Add("DnLegDnPressAfter", typeof(double));



            foreach (var deviceStateEvent in deviceStateEvents)
            {
                DataRow row = presRes.NewRow();


                if (deviceStateEvent.IsValveStateDetected)
                {
                    string valveName = deviceStateEvent.InstrumentName;
                    string downLegName = deviceStateEvent.LegName;
                    DateTime eventDetectedTime = deviceStateEvent.DetectedTime;
                    row["ValveName"] = valveName;
                    row["EventTime"] = eventDetectedTime;


                    if (downLegName != null)
                    {
                        string downStreamParamName = downLegName + ":DownstreamPressure";
                        string upStreamParamName = downLegName + ":UpstreamPressure";
                        var downStreamPressureData = data[downStreamParamName];
                        var upStreamPressureData = data[upStreamParamName];
                    }

                    List<List<(string name, string type)>> allpaths;

                    allpaths = _commonOperations.GetAllPathsToLegReverse(graph, valveName, devices, "device");
                    (double _, string upLegName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, true);
                    if (upLegName != null)
                    {
                        string downStreamParamName = upLegName + ":DownstreamPressure";
                        string upStreamParamName = upLegName + ":UpstreamPressure";
                        var downStreamPressureData = data[downStreamParamName];
                        var upStreamPressureData = data[upStreamParamName];
                    }

                }
            }
        }

    }
}
