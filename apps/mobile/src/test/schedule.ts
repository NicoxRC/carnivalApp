// A small sample schedule as the backend sends it (`/api/schedule`): two days,
// with the first parade under way.

export const TODAY = "2027-01-02";
export const TOMORROW = "2027-01-03";

export const SAMPLE_SCHEDULE = {
  today: TODAY,
  currentId: "d2-1",
  parades: [
    { id: "d2-1", name: "Desfile de Colonias", date: TODAY, startTime: "14:00", state: "in_progress", courseId: "c1" },
    { id: "d3-1", name: "Desfile de la Familia Castañeda", date: TOMORROW, startTime: "10:00", state: "scheduled", courseId: "c1" },
  ],
  events: [
    {
      id: "e1",
      date: TODAY,
      startTime: "19:00",
      endTime: "23:00",
      title: "Concierto en la Plaza",
      description: "",
      category: "stage",
      placeName: "Plaza de Nariño",
      lat: null,
      lng: null,
      sponsored: false,
    },
    {
      id: "e2",
      date: TOMORROW,
      startTime: "16:00",
      endTime: null,
      title: "Taller de máscaras",
      description: "",
      category: "kids",
      placeName: "Casa de la Cultura",
      lat: null,
      lng: null,
      sponsored: false,
    },
  ],
};
