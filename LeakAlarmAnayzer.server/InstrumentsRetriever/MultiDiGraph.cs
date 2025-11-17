using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace InstrumentsRetriever
{
    // Node class
    public class Node
    {

        public string Id { get; set; } = string.Empty;
        public Dictionary<string, object> Attributes { get; set; } = new Dictionary<string, object>();
    }

    // Edge class
    public class Edge
    {
        public Node From { get; set; } = new Node();
        public Node To { get; set; } = new Node();
        public Dictionary<string, object> Attributes { get; set; } = new Dictionary<string, object>();
    }
    public class MultiDiGraph
    {
        public Dictionary<string, Node> Nodes { get; set; } = new Dictionary<string, Node>();
        public List<Edge> Edges { get; set; } = new List<Edge>();

        // Add edge (creates nodes if not already exist)
        public void AddEdge(string fromId, string toId, Dictionary<string, object> attributes)
        {
            if (!Nodes.ContainsKey(fromId))
                Nodes[fromId] = new Node { Id = fromId };

            if (!Nodes.ContainsKey(toId))
                Nodes[toId] = new Node { Id = toId };

            Edge edge = new Edge
            {
                From = Nodes[fromId],
                To = Nodes[toId],
                Attributes = attributes
            };

            Edges.Add(edge);
        }

        // Get connected components (based on edges) BFS
        public List<List<Node>> GetConnectedComponents()
        {
            var visited = new HashSet<string>();
            var components = new List<List<Node>>();
           

            foreach (var node in Nodes.Values)
            {
                if (!visited.Contains(node.Id))
                {
                    var component = new List<Node>();
                    var queue = new Queue<Node>();
                    queue.Enqueue(node);
                    visited.Add(node.Id);

                    while (queue.Count > 0)
                    {
                        var current = queue.Dequeue();
                        component.Add(current);

                        foreach (var edge in Edges)
                        {
                            if (edge.From == current && !visited.Contains(edge.To.Id))
                            {
                                queue.Enqueue(edge.To);
                                visited.Add(edge.To.Id);
                            }
                            else if (edge.To == current && !visited.Contains(edge.From.Id))
                            {
                                queue.Enqueue(edge.From);
                                visited.Add(edge.From.Id);
                            }
                        }
                    }

                    components.Add(component);
                }
            }

            return components;
        }

        // Find the component that contains an edge with specific attribute value
        public List<Node> FindComponentContainingEdge(string attributeKey, string attributeValue)
        {
            var components = GetConnectedComponents();

            foreach (var component in components)
            {
                // Check if any edge inside this component matches
                var componentEdges = Edges.Where(e => component.Contains(e.From) || component.Contains(e.To));
                foreach (var edge in componentEdges)
                {
                    if (edge.Attributes.ContainsKey(attributeKey) &&
                        edge.Attributes[attributeKey].ToString() == attributeValue)
                    {
                        return component;
                    }
                }
            }
            return new List<Node>(); // Not found
        }

        // Delete all components except one
        public void KeepOnlyComponent(List<Node> keepComponent)
        {
            var keepNodeIds = keepComponent.Select(n => n.Id).ToHashSet();

            // Remove edges not related to kept nodes
            Edges = Edges.Where(e => keepNodeIds.Contains(e.From.Id) && keepNodeIds.Contains(e.To.Id)).ToList();

            // Remove nodes not in kept component
            Nodes = Nodes.Where(kvp => keepNodeIds.Contains(kvp.Key))
                         .ToDictionary(kvp => kvp.Key, kvp => kvp.Value);
        }

        public void RemoveClosedEdgesAndIsolatedNodes()
        {
            RemoveClosedEdges();
            RemoveIsolatedNodes();
        }
        public void RemoveClosedEdges()
        {
            // Remove all edges where the attribute "status" equals "closed"
            Edges = Edges.Where(e =>
                !e.Attributes.ContainsKey("status") ||
                !string.Equals(e.Attributes["status"]?.ToString(), "close", StringComparison.OrdinalIgnoreCase)
            ).ToList();
        }
        public void RemoveIsolatedNodes()
        {
            var connectedNodeIds = new HashSet<string>(
                Edges.SelectMany(e => new[] { e.From.Id, e.To.Id })
            );

            Nodes = Nodes
                .Where(kvp => connectedNodeIds.Contains(kvp.Key))
                .ToDictionary(kvp => kvp.Key, kvp => kvp.Value);
        }



        public List<string> GetStartEdgeNames()
        {
            var allUpNodes = Edges.Select(e => e.From.Id).ToHashSet();
            var allDownNodes = Edges.Select(e => e.To.Id).ToHashSet();

            var startUpNodes = allUpNodes.Except(allDownNodes).ToHashSet();

            var startEdgeNames = Edges
                .Where(e => startUpNodes.Contains(e.From.Id) && e.Attributes.ContainsKey("name") && e.Attributes["type"].ToString() == "3")
                .Select(e => e.Attributes["name"].ToString())
                .Distinct()
                .ToList();

            return startEdgeNames!;
        }
        //Checking whether there are LEGS after that node
        public bool DownStreamLEG(string nodeId)
        {
            var visited = new HashSet<string>();
            return DFSForwardType(nodeId, visited);
        }

        private bool DFSForwardType(string currentNodeId, HashSet<string> visited)
        {
            if (visited.Contains(currentNodeId)) return false;
            visited.Add(currentNodeId);

            foreach (var edge in Edges)
            {
                if (edge.From.Id == currentNodeId)
                {
                    // Check if edge type is 0
                    if (edge.Attributes.ContainsKey("type") &&
                        edge.Attributes["type"].ToString() == "-1")
                        return true;

                    if (DFSForwardType(edge.To.Id, visited))
                        return true;
                }
            }

            return false;
        }

        //Checking whether there are LEGS before that node
        public bool UpStreamLEG(string nodeId)
        {
            var visited = new HashSet<string>();
            return DFSBackwardType(nodeId, visited);
        }

        private bool DFSBackwardType(string currentNodeId, HashSet<string> visited)
        {
            if (visited.Contains(currentNodeId)) return false;
            visited.Add(currentNodeId);

            foreach (var edge in Edges)
            {
                if (edge.To.Id == currentNodeId)
                {
                    // Check if edge type is 0
                    if (edge.Attributes.ContainsKey("type") &&
                        edge.Attributes["type"].ToString() == "-1")
                        return true;

                    if (DFSBackwardType(edge.From.Id, visited))
                        return true;
                }
            }

            return false;
        }





        // Delete last edge of the graph
        //public void DeleteLastEdge()
        ///{
        ///    if (Edges.Count > 0)
        ///    {
        ///        Edges.RemoveAt(Edges.Count - 1);
        ///    }
        ///}


    }
}
