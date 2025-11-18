using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class VbsInformation
    {
        public List<string> ExternalFlowInstruments { get; set; } = new();
        public List<string> SupplyFlowInstruments { get; set; } = new();

        public List<string> DeliveryFlowInstruments { get; set; } = new();

        public List<string> PressureInstruments { get; set; } = new();
        public List<string> Valves { get; set; } = new();
        public List<string> Pumps { get; set; } = new();
        public List<string> PigInstruments { get; set; } = new();

        public List<string> OtherInstruments { get; set; } = new();
        public List<string> AllInstruments { get; set; } = new();

        public List<string> CalculatedPressures { get; set; } = new();



    }
}
