using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public class InstrumentData
	{
		public string MeterType { get; init; } = default!;
		public bool IsEffected { get; set; }

		public string InstrumentName { get; set; } ="";
		public string Channel { get; set; } = "";
	}
}
