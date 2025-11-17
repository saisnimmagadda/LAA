using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultData
{
	public class ResultDataDto
	{
		public string? LeakResult { get; set; }
		public string? LeakInfo { get; set; }
		public List<string>? EffectedInstruments { get; set; }
		public List<string>? EffectedQualities { get; set; }
		public List<CausalityRow>? CausalityTable { get; set; }
	}
}
