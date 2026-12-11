import api from './api'

const settingsService = {
       getSettings() {
              return api.get('/settings')
       },

       updateSettings(data) {
              return api.put('/settings', data)
       },

       getBusinessHours() {
              return api.get('/settings/hours')
       },

       updateBusinessHours(hours) {
              return api.put('/settings/hours', { hours })
       },

       getUnavailableTimeSlots() {
              return api.get('/settings/unavailable')
       },

       createUnavailableTimeSlot(data) {
              return api.post('/settings/unavailable', data)
       },

       deleteUnavailableTimeSlot(id) {
              return api.delete(`/settings/unavailable/${id}`)
       }
}

export default settingsService