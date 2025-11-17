using Data.Repositories.Contracts;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Data.Repositories
{
    public class LeakAlarmsRepository : ILeakAlarmsRepository
    {
        private readonly LeakAlarmsDbContext _context;

        public LeakAlarmsRepository(LeakAlarmsDbContext context)
        {
            _context = context;
        }

        public async Task<List<LeaksInfo>> GetAllAsync()
        {
            return await _context.LeakAlarms.ToListAsync();
        }

        public async Task UpdateIsAnalyzedAsync(int id, int value)
        {
            var entity = await _context.LeakAlarms.FindAsync(id);

            ValidateEntityExists(entity, id);

            entity!.IsAnalyzed = value;

            await _context.SaveChangesAsync();
        }
        private static void ValidateEntityExists<T>(T? entity, int id) where T : class
        {
            if (entity == null)
            {
                throw new KeyNotFoundException($"Entity with Id = {id} was not found.");
            }
        }

    }
}
