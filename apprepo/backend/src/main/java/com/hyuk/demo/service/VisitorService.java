package com.hyuk.demo.service;

import com.hyuk.demo.entity.Visitor;
import com.hyuk.demo.repository.VisitorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VisitorService {

    private final VisitorRepository visitorRepository;

    public Visitor save(String name, String purpose) {
        Visitor visitor = new Visitor();
        visitor.setName(name);
        visitor.setPurpose(purpose);
        return visitorRepository.save(visitor);
    }

    public List<Visitor> findAll() {
        return visitorRepository.findAll();
    }
}
