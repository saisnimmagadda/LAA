using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public class FilePayload
	{
		public string FileName { get; init; } = default!;
		public string FullPath { get; init; } = default!;
		public bool IsEffected { get; set; }  
	}
}
