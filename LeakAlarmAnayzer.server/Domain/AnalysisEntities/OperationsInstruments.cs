using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities
{
    public class OperationsInstruments
    {
        public int Id { get; set; }
        public List<string> Instruments { get; set; }= new List<string>();
    }
}
