using Domain.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface ILeakAlarmsService
    {
        Task<List<LeakInfoDto>> GetLeakIncidentsAsync();
        Task UpdateIsAnalyzedAsync(int id, int value);

    }
}
