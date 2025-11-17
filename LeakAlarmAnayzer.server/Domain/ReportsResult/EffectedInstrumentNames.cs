using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public class EffectedInstrumentNames
	{
		public List<string> EffectedFlowMeters { get; set; } = new();
		public List<string> EffectedPressureInstruments { get; set; } = new();
		public List<string> OtherInstruments { get; set; } = new();
	}
}
