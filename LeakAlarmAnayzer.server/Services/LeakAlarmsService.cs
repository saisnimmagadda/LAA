using AutoMapper;
using Data.Repositories.Contracts;
using Domain.DTOs;
using Services.Contracts;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services
{
    public  class LeakAlarmsService : ILeakAlarmsService
    {
        private readonly ILeakAlarmsRepository _repository;
        private readonly IMapper _mapper;

        public LeakAlarmsService(ILeakAlarmsRepository repository, IMapper mapper)
        {
            _repository = repository;
            _mapper = mapper;

        }

        public async Task<List<LeakInfoDto>> GetLeakIncidentsAsync()
        {
            var leaks = await _repository.GetAllAsync();
            return _mapper.Map<List<LeakInfoDto>>(leaks);
        }

        public Task UpdateIsAnalyzedAsync(int id, int value)
        {
            return _repository.UpdateIsAnalyzedAsync(id, value);
        }


    }
}
