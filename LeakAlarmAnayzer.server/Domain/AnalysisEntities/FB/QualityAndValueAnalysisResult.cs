using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class QualityAndValueAnalysisResult
    {
        public Dictionary<string, List<string>> InstrumentsQualities { get; set; } = new();
        public Dictionary<string, List<string>> GoodBadPersistences { get; set; } = new();
        public Dictionary<string, DataTable> FrozenInstruments { get; set; } = new();
        public Dictionary<string, string> OffsetInstruments { get; set; } = new();
        public Dictionary<string, string> GainInstruments { get; set; } = new();
        public Dictionary<string, DataTable> DeadBandInstruments { get; set; } = new();
        public List<RocAnalysisResult> RocResults { get; set; } = new();
        public List<string> NotGoodValves { get; set; } = new();
        public List<string> NotGoodFlowMeters { get; set; } = new();
        public Dictionary<string, List<(DateTime Time, double Average)>> Instrumentaverages { get; set; } = new();
        public List<NotGoodQualityInfo> NotGoodQualityInfos { get; set;} = new();
    
    }
}
