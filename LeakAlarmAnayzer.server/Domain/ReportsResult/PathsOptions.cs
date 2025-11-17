using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public sealed class PathsOptions
	{
		public string ModelPath { get; set; } = @"C:\PipelineManager\{0}.plds";
		public string LDSystemServers { get; set; } = "localhost";  // or CSV if you like
		public string LDSystemInstallationDrive { get; set; } = "C";


	}
}
