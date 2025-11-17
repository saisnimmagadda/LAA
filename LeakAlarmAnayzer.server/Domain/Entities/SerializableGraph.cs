using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class SerializableEdge
    {
        public string FromId { get; set; } = string.Empty;
        public string ToId { get; set; } = string.Empty;
        public Dictionary<string, object> Attributes { get; set; } = new Dictionary<string, object>();
    }

    public class SerializableGraph
    {
        public Dictionary<string, Node> Nodes { get; set; } = new Dictionary<string, Node>();
        public List<SerializableEdge> Edges { get; set; } = new List<SerializableEdge>();
    }
}
