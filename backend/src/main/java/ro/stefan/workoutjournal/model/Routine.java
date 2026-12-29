package ro.stefan.workoutjournal.model;

import jakarta.persistence.*;

@Entity
@Table(name = "routines")
public class Routine {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "owner_id")
    private Long ownerId;

    protected Routine() {}

    public Routine(String name, Long ownerId) {
        this.name = name.strip();
        this.ownerId = ownerId;
    }

    public void rename(String name) {
        this.name = name.strip();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }
}
