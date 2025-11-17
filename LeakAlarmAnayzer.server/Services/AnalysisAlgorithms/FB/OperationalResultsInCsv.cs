using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class OperationalResultsInCsv
    {
        private readonly IConfiguration _configuration;

        public OperationalResultsInCsv(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public DataTable StoreOperationalTypes(List<DateTime> vbsStartUps, List<DateTime> vbsShutDowns, List<RocAnalysisResult> rocResult, List<MeterSwitchoverResult> meterSwitchDetails, Dictionary<DateTime, int> n_conn)
        {
            var operationalEvents = new Dictionary<DateTime, OperationalEventsResult>();

            // Process VBS Startups
            foreach (var startUpTime in vbsStartUps)
            {
                if (!operationalEvents.ContainsKey(startUpTime))
                {
                    operationalEvents[startUpTime] = new OperationalEventsResult
                    {
                        Timestamp = startUpTime,
                        VBSStartUp = true,
                        VBSShutDown = false,
                        ROC = false,
                        MeterSwitched = false,
                        MeterConnected = false,
                        MeterDisconnected = false
                    };
                }
                else
                {
                    operationalEvents[startUpTime].VBSStartUp = true;
                }
            }

            // Process VBS Shutdowns
            foreach (var shutDownTime in vbsShutDowns)
            {
                if (!operationalEvents.ContainsKey(shutDownTime))
                {
                    operationalEvents[shutDownTime] = new OperationalEventsResult
                    {
                        Timestamp = shutDownTime,
                        VBSStartUp = false,
                        VBSShutDown = true,
                        ROC = false,
                        MeterSwitched = false,
                        MeterConnected = false,
                        MeterDisconnected = false
                    };
                }
                else
                {
                    operationalEvents[shutDownTime].VBSShutDown = true;
                }
            }

            // Process ROC Results
            foreach (var rocEvent in rocResult)
            {
                DateTime rocDate = (DateTime)rocEvent.Timestamp!;
                if (!operationalEvents.ContainsKey(rocDate))
                {
                    operationalEvents[rocDate] = new OperationalEventsResult
                    {
                        Timestamp = rocDate,
                        VBSStartUp = false,
                        VBSShutDown = false,
                        ROC = true,
                        MeterSwitched = false,
                        MeterConnected = false,
                        MeterDisconnected = false
                    };
                }
                else
                {
                    operationalEvents[rocDate].ROC = true;
                }
            }

            // Process Meter Switchover Results
            foreach (var switchoverEvent in meterSwitchDetails)
            {
                if (!operationalEvents.ContainsKey(switchoverEvent.SwitchoverTime))
                {
                    operationalEvents[switchoverEvent.SwitchoverTime] = new OperationalEventsResult
                    {
                        Timestamp = switchoverEvent.SwitchoverTime,
                        VBSStartUp = false,
                        VBSShutDown = false,
                        ROC = false,
                        MeterSwitched = true,
                        MeterConnected = false,
                        MeterDisconnected = false
                    };
                }
                else
                {
                    operationalEvents[switchoverEvent.SwitchoverTime].MeterSwitched = true;
                }
            }

            // Process Instrument Connection Events
            var dictList = n_conn.ToList();
            for (int i = 1; i < dictList.Count; i++)
            {
                if (dictList[i].Value > dictList[i - 1].Value)
                {
                    if (!operationalEvents.ContainsKey(dictList[i].Key))
                    {
                        operationalEvents[dictList[i].Key] = new OperationalEventsResult
                        {
                            Timestamp = dictList[i].Key,
                            VBSStartUp = false,
                            VBSShutDown = false,
                            ROC = false,
                            MeterSwitched = false,
                            MeterConnected = true,
                            MeterDisconnected = false
                        };
                    }
                    else
                    {
                        operationalEvents[dictList[i].Key].MeterConnected = true;
                    }
                }
                else if (dictList[i].Value < dictList[i - 1].Value)
                {
                    if (!operationalEvents.ContainsKey(dictList[i].Key))
                    {
                        operationalEvents[dictList[i].Key] = new OperationalEventsResult
                        {
                            Timestamp = dictList[i].Key,
                            VBSStartUp = false,
                            VBSShutDown = false,
                            ROC = false,
                            MeterSwitched = false,
                            MeterConnected = false,
                            MeterDisconnected = true
                        };
                    }
                    else
                    {
                        operationalEvents[dictList[i].Key].MeterDisconnected = true;
                    }
                }
            }
            ////foreach (var connectionEvent in connectionEvents)
            ////{
            ////    if (!operationalEvents.ContainsKey(connectionEvent.Timestamp))
            ////    {
            ////        operationalEvents[connectionEvent.Timestamp] = new OperationalEventsResult
            ////        {
            ////            Timestamp = connectionEvent.Timestamp,
            ////            VBSStartUp = false,
            ////            VBSShutDown = false,
            ////            ROC = false,
            ////            MeterSwitched = false,
            ////            MeterConnected = connectionEvent.IsConnected,
            ////            MeterDisconnected = !connectionEvent.IsConnected
            ////        };
            ////    }
            ////    else
            ////    {
            ////        // Update existing row
            ////        if (connectionEvent.IsConnected)
            ////        {
            ////            operationalEvents[connectionEvent.Timestamp].MeterConnected = true;
            ////        }
            ////        else
            ////        {
            ////            operationalEvents[connectionEvent.Timestamp].MeterDisconnected = true;
            ////        }
            ////    }
            ////}


            // Convert to DataTable and save to CSV
            return SaveOperationalEventsToCsv(operationalEvents.Values.ToList());
        }

        private static DataTable SaveOperationalEventsToCsv(List<OperationalEventsResult> events)
        {
            DataTable operationalTable = new DataTable();

            if (events.Count == 0) return operationalTable;

            // Sort events by timestamp
            var sortedEvents = events.OrderBy(e => e.Timestamp).ToList();

            operationalTable.Columns.Add("Timestamp", typeof(DateTime));
            operationalTable.Columns.Add("VBSStartUp", typeof(bool));
            operationalTable.Columns.Add("VBSShutDown", typeof(bool));
            operationalTable.Columns.Add("ROC", typeof(bool));
            operationalTable.Columns.Add("MeterSwitched", typeof(bool));
            operationalTable.Columns.Add("MeterConnected", typeof(bool));
            operationalTable.Columns.Add("MeterDisconnected", typeof(bool));

            foreach (var operationalEvent in sortedEvents)
            {
                operationalTable.Rows.Add(
                    operationalEvent.Timestamp,
                    operationalEvent.VBSStartUp,
                    operationalEvent.VBSShutDown,
                    operationalEvent.ROC,
                    operationalEvent.MeterSwitched,
                    operationalEvent.MeterConnected,
                    operationalEvent.MeterDisconnected
                );
            }

            return operationalTable;

            //// SaveDataTableToCsv(operationalTable, "OperationalEventsFinalResult");
        }

        public void SaveDataTableToCsv(DataTable table, string fileName)
        {
            string folderPath = _configuration["LeakAlarmsEachStageOutputs"]!;
            string csvFileName = $"{fileName}.csv";
            string csvPath = Path.Combine(folderPath, csvFileName);

            using (StreamWriter writer = new StreamWriter(csvPath))
            {
                // Write header
                for (int i = 0; i < table.Columns.Count; i++)
                {
                    writer.Write(table.Columns[i].ColumnName);
                    if (i < table.Columns.Count - 1)
                        writer.Write(",");
                }
                writer.WriteLine();

                // Write rows
                foreach (DataRow row in table.Rows)
                {
                    for (int i = 0; i < table.Columns.Count; i++)
                    {
                        var value = row[i]?.ToString()?.Replace(",", ""); // Clean value
                        writer.Write(value);
                        if (i < table.Columns.Count - 1)
                            writer.Write(",");
                    }
                    writer.WriteLine();
                }
            }
        }
    }
}
