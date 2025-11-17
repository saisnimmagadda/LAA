using AutoMapper;
using Domain.DTOs;
using Domain.Entities;

namespace LeakAlarmAnayzer.server.AutoMapping
{
    public class MappingProfile : Profile
    {
        public MappingProfile()
        {
            CreateMap<LeaksInfo, LeakInfoDto>(); // int → bool



        }
    }
}
