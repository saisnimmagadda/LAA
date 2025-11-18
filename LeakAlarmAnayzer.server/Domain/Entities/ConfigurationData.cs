using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class ConfigurationData
    {
        public DataTable? TblSENSOR {  get; set; }
        public DataTable? TblDEVICE { get; set; }
        public DataTable? TblINJECT { get; set; }
        public DataTable? TblLEG { get; set; }
        public DataTable? TblLdFreq { get; set; }

        public DataTable? TblLkCoef { get; set; }
        public DataTable? TblSystem { get; set; }
        public DataTable? TblVbs { get; set; }

        public int Persistence {  get; set; }
        public string HistoricalFrequency { get; set; } = string.Empty;
        public int ModelFrequency { get; set; }

    }
}
