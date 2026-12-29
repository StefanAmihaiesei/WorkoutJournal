package ro.stefan.workoutjournal.model;

import jakarta.persistence.*;

@Entity
@Table(name = "exercises")
public class Exercise {
    @Column(nullable = false, length = 100)
    private String name;
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id")
    private Long ownerId;

    public Exercise(String name, Long ownerId) {
        this.name = name.strip();
        this.ownerId = ownerId;
    }

    protected Exercise() {
    }

    public String getName() {
        return name;
    }
    public Long getId() {
        return id;
    }

}
