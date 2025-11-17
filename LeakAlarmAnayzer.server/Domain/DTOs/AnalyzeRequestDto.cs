using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.DTOs
{
    public class AnalyzeRequestDto
    {

        public int Id { get; set; }
        public string Model { get; set; } = string.Empty;
        public string Vbs { get; set; } = string.Empty;
        public string AvgPeriod { get; set; } = string.Empty;

        public string LeakSize { get; set; } = string.Empty;
        public string LeakDistance { get; set; } = string.Empty;
        public string LeakLeg { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
    }
}
