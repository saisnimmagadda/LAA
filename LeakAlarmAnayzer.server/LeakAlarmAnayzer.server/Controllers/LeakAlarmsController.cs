using Domain.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Services.Contracts;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace LeakAlarmAnalyzer.server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public sealed class LeakAlarmsController : ControllerBase
    {
        private readonly ILeakAlarmsService _service;

        public LeakAlarmsController(ILeakAlarmsService service)
        {
            _service = service;
        }

        [HttpGet("GetAll")]

        public async Task<IActionResult> GetAll()
        {
            var data = await _service.GetLeakIncidentsAsync();
            return Ok(data);
        }
    }
}
