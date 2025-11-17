using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class StartUpAndShutDownAnalysisResult
    {
        public Dictionary<DateTime, int> N_connected { get; set; } = new();
        public List<InstrumentConnectionEvent> ConnectionEvents { get; set; } = new();
        public Dictionary<string, List<DateTime>> InstrumentStartUps {  get; set; } = new();
        public Dictionary<string, List<DateTime>> InstrumentShutDowns { get; set; } = new();
        public Dictionary<string, List<List<(string name, string type)>>> InstrumentPaths { get; set; } = new();
        public Dictionary<DateTime, int> N_conn { get; set; } = new();
        public Dictionary<DateTime, int> N_discon { get; set; } = new();



    }
}
