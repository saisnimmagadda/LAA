using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms
{
    public class MilePosts
    {
        public MilePosts() { }


        public Dictionary<string, double> GetMilePosts(Dictionary<string, List<List<(string name, string type)>>> instrumentPaths, List<string> supplyInstruments, List<string> deliveryInstruments, DataTable legs, MultiDiGraph graph)
        {

            Dictionary<string, double> milePosts = new Dictionary<string, double>();
            try
            {
                foreach (var kvp in instrumentPaths)
                {
                    string instrument = kvp.Key;
                    var paths = kvp.Value;

                    // Skip if no paths
                    if (paths == null || paths.Count == 0)
                        continue;

                    // Find the shortest path (by node count)
                    var shortestPath = paths.OrderBy(path => path.Count).First();

                    // The last element in the path is the leg name
                    if (shortestPath.Count == 0)
                        continue;
                    string legName = shortestPath.Last().name;


                    // Find the row in legs table where NAME column matches legName using LINQ
                    var matchingRow = legs.AsEnumerable()
                        .FirstOrDefault(row => row.Field<string>("NAME") == legName);

                    if (matchingRow == null)
                        continue;
                    if (supplyInstruments.Contains(instrument))
                    {
                        // Retrieve UPMILP value from the matching row
                        object upmilpObj = matchingRow["UPMILP"];
                        if (upmilpObj == DBNull.Value)
                            continue;
                        double upmilp = Convert.ToDouble(upmilpObj);

                        if (!milePosts.ContainsKey(instrument)) milePosts[instrument] = upmilp;

                        // For all nodes of type "1" in the path, add to dictionary if not already present
                        foreach (var node in shortestPath)
                        {
                            if (node.type == "1" && !milePosts.ContainsKey(node.name))
                            {
                                milePosts[node.name] = upmilp;
                            }
                        }
                    }
                    else
                    {
                        // Find the LAST ELEMENT of this LEG
                        var lastElementRow = legs.AsEnumerable()
                            .Where(row => row.Field<string>("Class") == "ELEMNT" &&
                                         row.Field<string>("NAME")!.StartsWith(legName + "_"))
                            .OrderByDescending(row => row.Field<string>("NAME"))
                            .FirstOrDefault();
                        // Retrieve UPMILP value from the matching row
                        object dnmilpObj = lastElementRow!["RMPP"];
                        if (dnmilpObj == DBNull.Value)
                            continue;
                        double dnmilp = Convert.ToDouble(dnmilpObj);

                        if (!milePosts.ContainsKey(instrument)) milePosts[instrument] = dnmilp;

                        // For all nodes of type "1" in the path, add to dictionary if not already present
                        foreach (var node in shortestPath)
                        {
                            if (node.type == "1" && !milePosts.ContainsKey(node.name))
                            {
                                milePosts[node.name] = dnmilp;
                            }
                        }

                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }



            return milePosts;

        }

        public (double, string) GetPigMilePosts(List<List<(string name, string type)>> allpaths, DataTable legs, MultiDiGraph graph, bool isReceiver)
        {


            try
            {
                var paths = allpaths;

                // Skip if no paths
                if (paths == null || paths.Count == 0)
                    return (0.0, " ");

                // Find the shortest path (by node count)
                var shortestPath = paths.OrderBy(path => path.Count).First();

                // The last element in the path is the leg name
                if (shortestPath.Count == 0)
                    return (0.0, " ");
                string legName = shortestPath.Last().name;


                // Find the row in legs table where NAME column matches legName using LINQ
                var matchingRow = legs.AsEnumerable()
                    .FirstOrDefault(row => row.Field<string>("NAME") == legName);

                if (matchingRow == null)
                    return (0.0, " ");
                if (!isReceiver)
                {
                    // Retrieve UPMILP value from the matching row
                    object upmilpObj = matchingRow["UPMILP"];
                    if (upmilpObj == DBNull.Value)
                        return (0.0, " ");
                    double upmilp = Convert.ToDouble(upmilpObj);



                    return (upmilp, legName);
                }
                else
                {
                    // Find the LAST ELEMENT of this LEG
                    var lastElementRow = legs.AsEnumerable()
                        .Where(row => row.Field<string>("Class") == "ELEMNT" &&
                                     row.Field<string>("NAME")!.StartsWith(legName + "_"))
                        .OrderByDescending(row => row.Field<string>("NAME"))
                        .FirstOrDefault();
                    // Retrieve UPMILP value from the matching row
                    object dnmilpObj = lastElementRow!["RMPP"];
                    if (dnmilpObj == DBNull.Value)
                        return (0.0, " ");
                    double dnmilp = Convert.ToDouble(dnmilpObj);

                    return (dnmilp, legName);


                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }



            return (0.0, " ");

        }
    }
}
