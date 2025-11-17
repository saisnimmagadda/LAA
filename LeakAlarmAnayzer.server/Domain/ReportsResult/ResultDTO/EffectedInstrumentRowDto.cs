using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultDTO
{
    public sealed class EffectedInstrumentRowDto
    {
        public string OperationType { get; set; } = string.Empty;
        public string DeviceName { get; set; } = string.Empty;
        public string Quality { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
    }
}
