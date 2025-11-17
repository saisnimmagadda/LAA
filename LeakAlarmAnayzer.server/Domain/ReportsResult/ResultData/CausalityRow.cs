using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultData
{
	public sealed class CausalityRow
	{
		public int OperationId { get; set; }
		public string? EventType { get; set; }
		public double? EventMilePost { get; set; }
		public double? WaveSpeed { get; set; }
		public double? Lk { get; set; }
		public int? Propagation__sec__ { get; set; } // "Propagation (sec)" -> map manually if needed
		public int? Memory_Time__sec__ { get; set; } // "Memory Time (sec)"  -> map manually if needed
		public DateTime? DialatedWindowStartTime { get; set; }
		public DateTime? DialatedWindowEndTime { get; set; }
		public double? Overlap { get; set; }
		public DateTime? ImpactEndTime { get; set; }
		public double? Magnitude { get; set; }
		public double? Normalize { get; set; }
		public double? CausalityScore { get; set; }
	}
}
