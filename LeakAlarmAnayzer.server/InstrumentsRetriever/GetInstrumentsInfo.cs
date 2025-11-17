using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace InstrumentsRetriever
{
    public class GetInstrumentsInfo
    {
        private readonly IConfiguration _configuration;
        public  MultiDiGraph graph { get; set; }

        public GetInstrumentsInfo(IConfiguration configuration)
        {
            _configuration = configuration;
            graph = new MultiDiGraph();
        }

        public List<string> GetExternalFlowMeters(DataTable tblSENSOR)
        {
            List<string> result = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (sensorType != 3) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);

                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }
                if (devnamValue == string.Empty && isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }


            }

            return result;
        }


        public List<string> GetValveMeters(DataTable tblSENSOR)
        {
            List<string> result = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (sensorType != 20) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);

                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }
                if (devnamValue == string.Empty && isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }


            }

            return result;
        }
        public List<string> GetPumpMeters(DataTable tblSENSOR)
        {
            List<string> result = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (sensorType != 25) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);

                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }
                if (devnamValue == string.Empty && isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }


            }

            return result;
        }

        public List<string> GetPigInstruments(DataTable tblSENSOR)
        {
            List<string> result = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            //////HashSet<string?> graphEdgeNames = new HashSet<string?>(
            //////    graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
            //////               .Select(e => e.Attributes["name"].ToString())
            //////);

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (sensorType != 23 && sensorType != 24) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;



                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);

                if (isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }


            }

            return result;
        }

        public List<string> GetInstrumentsBySpecification(DataTable tblSENSOR, string primaryCause)
        {
            List<string> result = new List<string>();
            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );


            List<int>? flowInstrumentsTypes = _configuration.GetSection("SensorTypeSettings:FlowInstruments").Get<List<int>>();
            List<int>? packingrateInstruments = _configuration.GetSection("SensorTypeSettings:PackingRateInstruments").Get<List<int>>();
            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (primaryCause == "FlowBalance" && !flowInstrumentsTypes!.Contains(sensorType)) continue;
                if (primaryCause == "PackingRate" && !packingrateInstruments!.Contains(sensorType)) continue;
                ///if (primaryCause == "Both" && !flowInstrumentsTypes!.Contains(sensorType) && !packingrateInstruments!.Contains(sensorType)) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);

                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }
                if (devnamValue == string.Empty && isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }

                //if (isNodeValid || isDevnamValid)
                ///{
                //    //if (tblSENSOR.Columns.Contains("NAME") && !sensorRow.IsNull("NAME"))
                ///    //{
                ///    //    string nameValue = sensorRow["NAME"].ToString().Trim();
                ///    //    sensorNames.Add(nameValue);
                //    //}

                ///    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                ///    sensorNames.Add(nameValue);
                ///}
            }

            return result;
        }

        public static int GetValveStatus(string name, List<string> csvFiles)
        {
            int c = 1;
            string fileEndWith = name + "^Value.csv";

            /// Find the file that ends with the specified suffix
            string filePath = csvFiles
            .FirstOrDefault(f => f.EndsWith(fileEndWith, StringComparison.OrdinalIgnoreCase))!;

            if (filePath != null)
            {
                // Define the datetime range
                //DateTime startTime = DateTime.Parse("12/24/2024 10:00:00 AM"); && (timestamp >= startTime && timestamp <= endTime)
                ///DateTime endTime = DateTime.Parse("12/24/2024 10:02:00 AM");
                var lines = File.ReadAllLines(filePath);

                // Start from second row (skip header)
                for (int i = 1; i < lines.Length; i++)
                {
                    var columns = lines[i].Split(',');

                    /// DateTime timestamp = DateTime.Parse(columns[0].Trim());

                    if (columns.Length >= 2 && columns[1].Trim().ToString() == "0") //valve closed
                    {
                        c = 0;
                        break;
                    }
                }
            }

            return c;
        }
        public void CreateGraph(List<DataTable> configData, string vbs, List<string> csvFiles)
        {
            var tblDEVICE = configData.FirstOrDefault(x => x.TableName == "DEVICE");
            var tblLEG = configData.FirstOrDefault(x => x.TableName == "LEG");
            var tblVBS = configData.FirstOrDefault(x => x.TableName == "VBS");

            var legsList = new List<string>();

            // Find the row where NAME = vbs
            var row = tblVBS!.AsEnumerable()
                            .FirstOrDefault(r => r.Field<string>("NAME") == vbs);

            if (row != null)
            {
                var legs = row.Field<string>("LEGS");

                if (!string.IsNullOrEmpty(legs))
                {
                    // Split the LEGS string by comma into a list and trim each leg
                    legsList = legs.Split(',').Select(l => l.Trim()).ToList();
                }
            }

            // Add LEG edges first
            foreach (var leg in legsList)
            {
                // Search the leg in tblLEG
                var legrow = tblLEG!.AsEnumerable()
                                .FirstOrDefault(r => r.Field<string>("NAME") == leg);

                if (legrow != null)
                {
                    var upNode = legrow.Field<string>("UPNODE")?.Trim();
                    var dnNode = legrow.Field<string>("DNNODE")?.Trim();

                    if (!string.IsNullOrEmpty(upNode) && !string.IsNullOrEmpty(dnNode))
                    {
                        graph.AddEdge(upNode, dnNode, new Dictionary<string, object> { { "name", leg }, { "status", "open" }, { "type", "-1" } });
                    }
                }
            }

            // Add device edges
            foreach (var devicerow in tblDEVICE!.AsEnumerable())
            {
                var name = devicerow.Field<string>("NAME")?.Trim();
                var upNode = devicerow.Field<string>("UPNODE")?.Trim();
                var dnNode = devicerow.Field<string>("DNNODE")?.Trim();
                var type = devicerow.Field<string>("TYPE")?.Trim();

                if (!string.IsNullOrEmpty(name) && !string.IsNullOrEmpty(upNode) && !string.IsNullOrEmpty(dnNode) && !string.IsNullOrEmpty(type))
                {
                    graph.AddEdge(upNode, dnNode, new Dictionary<string, object> { { "name", name }, { "status", "open" }, { "type", type } });
                }
            }

         ////   var edges1 = graph.Edges;
            // Keep only the component containing the first leg
            if (legsList.Count > 0)
            {
                var keepComponent = graph.FindComponentContainingEdge("name", legsList[0]);
                if (keepComponent != null)
                {
                    graph.KeepOnlyComponent(keepComponent);
                }
            }
        ////    var edge2 = graph.Edges;
            // Process valve statuses
            List<string> excludedDevices = new List<string>();
            foreach (var edge in graph.Edges)
            {
                if (edge.Attributes.ContainsKey("type"))
                {
                    var name = edge.Attributes["name"].ToString();
                    var type = edge.Attributes["type"].ToString();

                    if (type == "1") // valve
                    {
                        int status = GetValveStatus(name!, csvFiles);
                        if (status == 1)
                        {
                            edge.Attributes["status"] = "close";
                            excludedDevices.Add(name!);
                        }
                    }
                    else if (type == "2") // pump station
                    {
                        bool isAfterLEG = graph.DownStreamLEG(edge.To.Id);
                        bool isBeforeLEG = graph.UpStreamLEG(edge.From.Id);
                        if (!isAfterLEG || !isBeforeLEG)
                        {
                            edge.Attributes["status"] = "close";
                            excludedDevices.Add(name!);
                        }
                    }
                }
            }


        }


        public List<string> GetPressureMeters(DataTable tblSENSOR)
        {
            List<string> result = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                int sensorType = Convert.ToInt32(sensorRow["TYPE"]);
                if (sensorType != 1) continue;
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);

                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }
                if (isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    result.Add(nameValue);
                }


            }

            return result;
        }

        public List<string> GetAllInstruments(DataTable tblSENSOR)
        {
            List<string> sensorNames = new List<string>();

            // Create a HashSet for fast lookup of Node IDs and Edge Names
            HashSet<string> graphNodeIds = new HashSet<string>(graph.Nodes.Keys);
            HashSet<string?> graphEdgeNames = new HashSet<string?>(
                graph.Edges.Where(e => e.Attributes.ContainsKey("name"))
                           .Select(e => e.Attributes["name"].ToString())
            );

            foreach (DataRow sensorRow in tblSENSOR!.Rows)
            {
                string nodeValue = tblSENSOR.Columns.Contains("NODE") && !sensorRow.IsNull("NODE")
                    ? (sensorRow["NODE"] as string)?.Trim() ?? string.Empty
                    : string.Empty;

                string devnamValue = tblSENSOR.Columns.Contains("DEVNAM") && !sensorRow.IsNull("DEVNAM")
                    ? (sensorRow["DEVNAM"] as string)?.Trim() ?? string.Empty
                    : string.Empty;



                bool isNodeValid = !string.IsNullOrEmpty(nodeValue) && graphNodeIds.Contains(nodeValue);
                /// bool isDevnamValid = string.IsNullOrEmpty(nodeValue) && !string.IsNullOrEmpty(devnamValue) && graphEdgeNames.Contains(devnamValue);
                if (devnamValue != string.Empty && graphEdgeNames.Contains(devnamValue))
                {
                    var edge = graph.Edges.FirstOrDefault(e => e.Attributes.ContainsKey("name") && e.Attributes["name"].ToString() == devnamValue);
                    string status = edge!.Attributes["status"].ToString() ?? "close";
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    if (status == "open")
                    {
                        sensorNames.Add(nameValue);
                    }
                }
                if (isNodeValid)
                {
                    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                    sensorNames.Add(nameValue);
                }


                //if (isNodeValid || isDevnamValid)
                ///{
                ////    //if (tblSENSOR.Columns.Contains("NAME") && !sensorRow.IsNull("NAME"))
                ////    //{
                ////    //    string nameValue = sensorRow["NAME"].ToString().Trim();
                ////    //    sensorNames.Add(nameValue);
                ////    //}

                ////    string nameValue = (sensorRow["NAME"] as string)?.Trim() ?? string.Empty;
                ////    sensorNames.Add(nameValue);
                ///}
            }



            return sensorNames;
        }
        public List<string> GetSupplyInstruments(DataTable tblINJECT, List<string> externalInstruments)
        {
            // Convert NAME column to a HashSet for fast lookup
            HashSet<string> nameSet = new HashSet<string>(
                tblINJECT.Rows.Cast<DataRow>().Select(r => r["NAME"].ToString())!
            );

            // Filter inputList where name is present in DataTable
            List<string> filteredList = externalInstruments
                .Where(name => nameSet.Contains(name))
                .ToList();

            return filteredList;
        }

    }
}
