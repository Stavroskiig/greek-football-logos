package com.gfl.api.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "league")
@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class League {

    @Id
    private String id;

    private String name;

    private Integer level;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Sport sport = Sport.FOOTBALL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Gender gender = Gender.MEN;

    public League(String id, String name, Integer level) {
        this.id = id;
        this.name = name;
        this.level = level;
        this.sport = Sport.FOOTBALL;
        this.gender = Gender.MEN;
    }
}
