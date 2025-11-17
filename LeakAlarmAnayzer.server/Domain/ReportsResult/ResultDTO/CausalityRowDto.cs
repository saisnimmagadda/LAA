using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultDTO
{
	public sealed class CausalityRowDto
	{
		public int OperationId { get; set; }
		public string EventType { get; set; } = string.Empty;
		public double EventMilePost { get; set; }
		public double WaveSpeed { get; set; }
		public double Lk { get; set; }
		public double PropagationSec { get; set; }        // from "Propagation (sec)"
		public double MemoryTimeSec { get; set; }         // from "Memory Time (sec)"
		public string DialatedWindowStartTime { get; set; } = string.Empty;
		public string DialatedWindowEndTime { get; set; } = string.Empty;
		public double Overlap { get; set; }
		public string ImpactEndTime { get; set; } = string.Empty;
		public double Magnitude { get; set; }
		public double Normalize { get; set; }
		public double CausalityScore { get; set; }
	}
}
