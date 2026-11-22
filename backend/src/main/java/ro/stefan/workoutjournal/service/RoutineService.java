package ro.stefan.workoutjournal.service;


import org.springframework.stereotype.Service;
import ro.stefan.workoutjournal.model.Routine;
import ro.stefan.workoutjournal.repository.RoutineRepository;

import java.util.List;
@Service
public class RoutineService {
    private final RoutineRepository routineRepository;
    public RoutineService(RoutineRepository routineRepository){
        this.routineRepository = routineRepository;
    }
    public List<Routine> getRoutines(){
        return routineRepository.findAll();
    }
    public Routine getRoutineById(Long id){
        return routineRepository.findById(id).orElse(null);
    }
    public Routine createRoutine(String name){
        Routine routine = new Routine(name);
        return routineRepository.save(routine);
    }
}
